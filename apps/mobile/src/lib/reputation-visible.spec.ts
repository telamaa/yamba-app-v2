/**
 * reputation-visible.spec.ts — la réputation se montre, elle ne se déduit pas (D141).
 * =====================================================================================
 * Ce que ces fiches tiennent :
 *   ① le niveau vient du SERVEUR, et la déduction « zéro avis = Nouveau » a
 *     disparu — elle mentait pour un Voyageur dont les notes ne sont pas
 *     encore révélées (double-aveugle D53, cause réparée par D136) ;
 *   ② l'écran montre les FAITS qui composent le niveau, jamais une note
 *     globale opaque (D29 ①, mot pour mot) ;
 *   ③ les niveaux et LEURS CRITÈRES sont ceux du site, mot pour mot, et les
 *     clés CALCULÉES existent dans les deux dictionnaires (angle mort D83 2A) ;
 *   ④ l'app sait enfin SUIVRE : l'onglet « Voyageurs suivis » pouvait être lu
 *     et jamais rempli.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { NIVEAUX_DE_REPUTATION, niveauDeReputation, tonDuNiveau } from '@/lib/reputation';

const MOBILE = resolve(__dirname, '../..');
const DEPOT = resolve(MOBILE, '../..');
const lire = (chemin: string) => readFileSync(join(DEPOT, chemin), 'utf8');
const dico = (langue: 'fr' | 'en') =>
  JSON.parse(lire(`apps/mobile/messages/${langue}/publicProfile.json`)) as Record<string, any>;
const dicoSite = (langue: 'fr' | 'en') =>
  JSON.parse(lire(`apps/user-ui/messages/${langue}/user-profile.json`)) as Record<string, any>;

const ECRAN = () => lire('apps/mobile/src/app/user/[slug].tsx');
const FICHE = () => lire('apps/mobile/src/app/trip/[id].tsx');

describe('D141 ① — le niveau est servi, plus déduit', () => {
  it('le contrat du trajet le porte', () => {
    expect(lire('packages/libs/api-contracts/src/trip/trip-public.schema.ts')).toContain('reputationLevel: z.enum(["NEW", "CONFIRMED", "TOP"])');
    expect(lire('apps/mobile/src/lib/api/trip.api.ts')).toContain("reputationLevel: 'NEW' | 'CONFIRMED' | 'TOP'");
  });

  it('la déduction « zéro avis = Nouveau » a disparu de la fiche', () => {
    // Elle mentait pour un Voyageur ayant terminé douze courses dont aucune
    // note n'est encore révélée — et c'est D136 qui vient de réparer la cause
    // de ces révélations en retard.
    expect(FICHE()).not.toContain("t('tripper.newTripper')");
    expect(FICHE()).toContain("tp(`reputation.carrier.${carrier?.reputationLevel ?? 'NEW'}.label`)");
  });

  it('et la clé morte a été SUPPRIMÉE des dictionnaires, pas exceptée', () => {
    for (const langue of ['fr', 'en'] as const) {
      const tripDetail = JSON.parse(lire(`apps/mobile/messages/${langue}/tripDetail.json`)) as Record<string, any>;
      expect(tripDetail.tripper).not.toHaveProperty('newTripper');
    }
  });

  it('le serveur le lit et le sert, avec son défaut de départ', () => {
    const controleur = lire('apps/trip-service/src/controllers/trip.controller.ts');
    expect(controleur).toContain('reputationLevel: true');
    // « NEW » quand la dénormalisation n'a pas encore tourné : c'est le
    // niveau de départ, pas une absence.
    expect(controleur).toContain('carrierPage.reputationLevel ?? "NEW"');
  });
});

describe('D141 ② — des faits, jamais une note globale opaque', () => {
  it('les trois faits qui composent un niveau sont à l’écran', () => {
    // La clé est CALCULÉE (`facts.${cle}`) : on vise les trois identifiants
    // que l'écran énumère, pas la chaîne complète — viser la chaîne serait
    // chercher un mot que le code n'écrit jamais (treizième fois ce mois-ci).
    const ecran = ECRAN();
    for (const fait of ["cle: 'rating'", "cle: 'completed'", "cle: 'lateCancellations'"]) {
      expect(ecran).toContain(fait);
    }
    expect(ecran).toContain('t(`facts.${fait.cle}`)');
    // Et les trois clés existent dans les deux dictionnaires.
    for (const langue of ['fr', 'en']) {
      for (const cle of ['rating', 'completed', 'lateCancellations']) {
        expect(typeof dico(langue as 'fr' | 'en').facts[cle]).toBe('string');
      }
    }
  });

  it('le niveau ne s’affiche JAMAIS seul : ses critères l’accompagnent', () => {
    // Un badge sans ses faits est exactement la « note globale opaque » que
    // D29 ① refuse.
    expect(ECRAN()).toContain('.criteria`)');
  });

  it('le ton du niveau vient de la table des tons, pas d’un littéral (D133)', () => {
    const ecran = ECRAN();
    expect(ecran).toContain('habillageDuTon(');
    expect(ecran).not.toMatch(/backgroundColor: '#[0-9A-Fa-f]{6}'/);
  });

  it('un niveau inconnu ne sort pas : l’écran préfère son défaut à un code brut', () => {
    for (const inconnu of [null, undefined, '', 'PLATINE', 'new']) {
      expect(niveauDeReputation(inconnu as string | null)).toBe('NEW');
    }
    expect(niveauDeReputation('TOP')).toBe('TOP');
  });

  it('le ton suit le niveau, et il a UN domicile', () => {
    expect(tonDuNiveau('NEW')).toBe('neutre');
    expect(tonDuNiveau('CONFIRMED')).toBe('encours');
    expect(tonDuNiveau('TOP')).toBe('fait');
    // Zéro import : le harnais doit pouvoir le charger (frontière A223).
    expect(lire('apps/mobile/src/lib/reputation.ts')).not.toMatch(/^import /m);
  });
});

describe('D141 ③ — les niveaux sont ceux du site, mot pour mot', () => {
  const roles = ['carrier', 'shipper'] as const;

  it.each(['fr', 'en'] as const)('%s : labels et critères identiques des deux côtés', (langue) => {
    for (const role of roles) {
      for (const niveau of NIVEAUX_DE_REPUTATION) {
        expect(dico(langue).reputation[role][niveau].label).toBe(dicoSite(langue).reputation[role][niveau].label);
        expect(dico(langue).reputation[role][niveau].criteria).toBe(dicoSite(langue).reputation[role][niveau].criteria);
      }
    }
  });

  it('la clé CALCULÉE existe dans les deux dictionnaires (angle mort D83 2A)', () => {
    // Ni `tsc` (un gabarit se type toujours), ni le contrôle i18n de la CI
    // (il compare FR et EN ENTRE EUX, donc deux absences se répondent), ni le
    // harnais ne la voient. Une clé absente ferait lire le CHEMIN au membre.
    for (const langue of ['fr', 'en'] as const) {
      for (const role of roles) {
        for (const niveau of NIVEAUX_DE_REPUTATION) {
          expect(typeof dico(langue).reputation[role][niveau].label).toBe('string');
          expect((dico(langue).reputation[role][niveau].criteria as string).length).toBeGreaterThan(10);
        }
      }
    }
  });

  it('les trois niveaux recopiés sont ceux du serveur', () => {
    expect([...NIVEAUX_DE_REPUTATION]).toEqual(['NEW', 'CONFIRMED', 'TOP']);
    expect(lire('packages/libs/api-contracts/src/auth/member-auth.schema.ts')).toContain('z.enum(["NEW", "CONFIRMED", "TOP"])');
  });
});

describe('D141 ④ — l’app sait enfin suivre', () => {
  it('le geste existe, dans les deux sens', () => {
    const api = lire('apps/mobile/src/lib/api/public-user.api.ts');
    expect(api).toContain("method: suivre ? 'POST' : 'DELETE'");
  });

  it('l’état vient du serveur, jamais d’une mémoire locale', () => {
    const ecran = ECRAN();
    expect(ecran).toContain('profil.suiviParMoi');
    // On RELIT après le geste : l'état du suivi appartient au serveur.
    expect(ecran).toContain('await charger();');
  });

  it('un visiteur non connecté ne se voit pas proposer le geste', () => {
    // `isFollowedByMe` vaut null hors session : on ne propose pas un geste
    // qui finirait en 401.
    expect(ECRAN()).toContain('etat.profil.suiviParMoi !== null && !etat.profil.cestMoi');
  });

  it('la marge haute n’est comptée QU’UNE FOIS (D107)', () => {
    // Vu à l'écran : avec `useTopInset` ET `edges={['top']}`, le retour
    // descendait d'un pouce. Le bord haut appartient à l'un des deux, jamais
    // aux deux.
    const ecran = ECRAN();
    expect(ecran).toContain('useTopInset()');
    expect(ecran).toContain("edges={['left', 'right']}");
    expect(ecran).not.toContain("edges={['top'");
  });

  it('et la rangée du Voyageur mène enfin quelque part (D141 1C)', () => {
    const fiche = FICHE();
    expect(fiche).toContain('router.push(`/user/${trip.tripper.publicSlug}`)');
    expect(fiche).toContain('chevron-forward');
    // Le commentaire qui disait l'absence de l'écran doit être parti.
    expect(fiche).not.toContain("la fiche profil publique n'existe pas dans");
  });
});
