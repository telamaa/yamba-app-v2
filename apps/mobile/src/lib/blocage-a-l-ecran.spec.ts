import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  BLOCAGE_DEMANDE_CONFIRMATION,
  CE_QUE_LE_BLOCAGE_FAIT,
  CE_QUE_LE_BLOCAGE_NE_FAIT_PAS,
  CLE_DE_LA_LISTE_VIDE,
  CLE_DU_MOTIF_DE_RESERVATION_RETIREE,
  DEBLOCAGE_DEMANDE_CONFIRMATION,
  cleDeLaConsequence,
  consequencesDuBlocage,
  gesteDeBlocage,
  ordonnerLesBlocages,
  pageDuMembreLisible,
  relationDeBlocage,
  reservationProposable,
  signalementProposable,
  type Consequence,
} from '@/lib/blocage-de-membre';

/**
 * blocage-a-l-ecran.spec.ts — « ne plus faire affaire », à l'écran (D245).
 * =========================================================================
 * Ce que ces fiches tiennent, et surtout ce qu'elles REFUSENT :
 *   ① l'interface ne peut pas dire « cette personne m'a bloqué » — pas parce
 *      qu'on y pense, parce que **le type ne le permet pas** (BLO-02) ;
 *   ② le geste n'est jamais proposé là où le serveur le refuserait ;
 *   ③ les deux moitiés des conséquences sont DISJOINTES, et toutes les deux
 *      affichées (BLO-01) ;
 *   ④ la page reste lisible, seul le geste de réservation disparaît (BLO-07) ;
 *   ⑤ les clés CALCULÉES existent dans les QUATRE dictionnaires (défaut D83) ;
 *   ⑥ les deux copies du module sont la même, à l'octet ;
 *   ⑦ et les écrans branchent bien ce que le serveur sert — dans les deux
 *      sens, ce que le client peut LIRE et ce qu'il peut ÉMETTRE (D101/D102).
 */
const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const RACINE = resolve(MOBILE, '../..');

const lire = (p: string) => readFileSync(p, 'utf8');

describe('① ce que l’interface a le DROIT de savoir', () => {
  it('un visiteur n’a pas de relation de blocage : `bloqueParMoi` vaut null', () => {
    expect(relationDeBlocage({ estSonProfil: false, bloqueParMoi: null })).toBe('inconnue');
  });

  it('son propre profil l’emporte, même sur une donnée abîmée', () => {
    // Un `bloqueParMoi` vrai sur son propre profil serait une donnée fausse :
    // on ne la laisse pas décider d'un écran.
    expect(relationDeBlocage({ estSonProfil: true, bloqueParMoi: true })).toBe('soi-meme');
    expect(relationDeBlocage({ estSonProfil: true, bloqueParMoi: null })).toBe('soi-meme');
  });

  it('« j’ai bloqué » est le SEUL état de blocage, et false n’en est pas un', () => {
    expect(relationDeBlocage({ estSonProfil: false, bloqueParMoi: true })).toBe('bloque-par-moi');
    expect(relationDeBlocage({ estSonProfil: false, bloqueParMoi: false })).toBe('inconnue');
  });

  it('**le type n’a AUCUN membre pour « cette personne m’a bloqué »**', () => {
    /**
     * La fiche la plus importante du lot, et elle ne regarde pas un
     * comportement : elle regarde le TYPE.
     *
     * BLO-02 interdit de révéler qu'on a été bloqué (doctrine SIG-04). Une
     * règle écrite dans un commentaire se contourne par distraction ; une
     * règle qu'aucun type ne permet d'écrire ne se contourne pas — c'est la
     * forme de D105 (le `BackButton` sans prop `size`) et de D241 1B (le
     * `Record` exhaustif des preuves).
     *
     * On lit donc la SOURCE du module, et on exige que l'union soit close sur
     * trois états. Ajouter un quatrième état de blocage rougit ici, et c'est
     * là qu'on relira pourquoi.
     */
    const source = lire(join(MOBILE, 'src/lib/blocage-de-membre.ts'));
    const union = /export type RelationDeBlocage = ([^;]+);/.exec(source);
    expect(union).not.toBeNull();
    const etats = (union as RegExpExecArray)[1]
      .split('|')
      .map((e) => e.trim().replace(/^'|'$/g, ''))
      .filter(Boolean);
    expect(etats).toEqual(['inconnue', 'soi-meme', 'bloque-par-moi']);
  });

  it('et aucun des deux fronts ne déclare un champ pour le sens inverse', () => {
    /**
     * Le type ci-dessus ne protège que ce module. Un écran pourrait recevoir
     * du serveur un `blockedMe` et l'afficher sans passer par lui — donc on
     * balaie les DEUX fronts et le contrat. *Une règle de confidentialité se
     * vérifie là où la donnée entre, pas là où on espère qu'elle passe.*
     */
    const fichiers = [
      join(MOBILE, 'src/lib/api/public-user.api.ts'),
      join(MOBILE, 'src/lib/api/trip.api.ts'),
      join(MOBILE, 'src/lib/api/blocks.api.ts'),
      join(WEB, 'src/lib/public-user.types.ts'),
      join(WEB, 'src/services/blocks.api.ts'),
      join(RACINE, 'packages/libs/api-contracts/src/auth/member-blocks.schema.ts'),
      join(RACINE, 'packages/libs/api-contracts/src/trip/trip-public.schema.ts'),
    ];
    const fautifs: string[] = [];
    for (const f of fichiers) {
      // On vise l'USAGE (un champ déclaré), jamais un mot dans une phrase :
      // ces fichiers EXPLIQUENT la règle en citant le sens interdit, et une
      // fiche qui viserait le mot rougirait sur sa propre documentation —
      // défaut payé six fois ce mois-ci.
      const sansCommentaires = lire(f)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      if (/\b(blockedMe|blockedByThem|hasBlockedMe|bloquePar(Lui|Elle|Eux))\b/.test(sansCommentaires)) {
        fautifs.push(f.replace(RACINE, ''));
      }
    }
    expect(fautifs).toEqual([]);
  });
});

describe('② le geste n’est proposé que là où le serveur l’accepte', () => {
  it('jamais à un visiteur non connecté — le serveur exige une session', () => {
    expect(gesteDeBlocage({ connecte: false, relation: 'inconnue' })).toBeNull();
    expect(gesteDeBlocage({ connecte: false, relation: 'bloque-par-moi' })).toBeNull();
    expect(signalementProposable({ connecte: false, relation: 'inconnue' })).toBe(false);
  });

  it('jamais sur son propre profil — le serveur répond `OWN_TARGET`', () => {
    expect(gesteDeBlocage({ connecte: true, relation: 'soi-meme' })).toBeNull();
    expect(signalementProposable({ connecte: true, relation: 'soi-meme' })).toBe(false);
  });

  it('« bloquer » quand rien n’est posé, « débloquer » quand c’est posé', () => {
    expect(gesteDeBlocage({ connecte: true, relation: 'inconnue' })).toBe('bloquer');
    expect(gesteDeBlocage({ connecte: true, relation: 'bloque-par-moi' })).toBe('debloquer');
  });

  it('et signaler reste possible sur quelqu’un qu’on a déjà bloqué', () => {
    // Les deux gestes sont distincts (BLO-05) : bloquer n'est pas un signal de
    // modération, donc avoir bloqué n'épuise pas le droit de signaler.
    expect(signalementProposable({ connecte: true, relation: 'bloque-par-moi' })).toBe(true);
  });
});

describe('③ les deux moitiés des conséquences', () => {
  it('leur intersection est VIDE', () => {
    // Une conséquence ne peut pas être annoncée comme faite ET comme épargnée
    // dans le même écran : la contradiction serait lue comme une erreur de
    // produit, et elle en serait une.
    const faites = new Set<string>(CE_QUE_LE_BLOCAGE_FAIT);
    const communes = CE_QUE_LE_BLOCAGE_NE_FAIT_PAS.filter((c) => faites.has(c));
    expect(communes).toEqual([]);
  });

  it('et aucune des deux n’est vide — un écran qui n’énonce qu’une moitié trompe', () => {
    const { faites, epargnees } = consequencesDuBlocage();
    expect(faites.length).toBeGreaterThan(0);
    expect(epargnees.length).toBeGreaterThan(0);
  });

  it('la livraison en cours figure explicitement parmi ce qui NE change pas (BLO-01)', () => {
    // La règle la plus contre-intuitive du chantier, et la seule dont
    // l'absence ferait croire qu'un blocage annule une livraison payée.
    expect(CE_QUE_LE_BLOCAGE_NE_FAIT_PAS).toContain('livraisonEnCoursPoursuivie');
    expect(CE_QUE_LE_BLOCAGE_NE_FAIT_PAS).toContain('personneNEstAvertie');
  });

  it('bloquer demande une confirmation, débloquer non', () => {
    // Asymétrie VOULUE : la confirmation ne demande pas « es-tu sûr ? », elle
    // énonce les six lignes. Débloquer n'a rien à énoncer.
    expect(BLOCAGE_DEMANDE_CONFIRMATION).toBe(true);
    expect(DEBLOCAGE_DEMANDE_CONFIRMATION).toBe(false);
  });
});

describe('④ la page reste lisible, le geste disparaît (BLO-07)', () => {
  it('la page d’un membre est lisible dans les TROIS relations', () => {
    // La masquer mentirait sur son existence (règle 403/404 du dépôt), et un
    // 404 apprendrait au visiteur bloqué qu'il l'est — ce que BLO-02 interdit.
    for (const relation of ['inconnue', 'soi-meme', 'bloque-par-moi'] as const) {
      expect(pageDuMembreLisible(relation)).toBe(true);
    }
  });

  /**
   * ⚠️ **« SOI-MÊME » EST PASSÉ À `false` EN R56.4, ET AUCUN COMPORTEMENT NE
   * CHANGE.** Les deux appelants de cette fonction (tous deux sur le site)
   * passent `estSonProfil: false` en dur : la valeur était inatteignable, donc
   * jamais confrontée. Sa jumelle `discussionProposable`, elle, est atteignable
   * — la page publique d'un membre EST servie à ce membre — et y rendait `true`,
   * ce qui offrait au téléphone « Discuter avec <moi> » sur son propre profil.
   *
   * Les deux gestes partagent une doctrine (*un geste qui ne peut pas aboutir ne
   * s'affiche pas*, D148 1C) et une fiche les verrouille ensemble : on a donc
   * aligné la doctrine, pas desserré le verrou.
   */
  it('la réservation disparaît quand J’AI bloqué — et sur son PROPRE profil', () => {
    expect(reservationProposable('bloque-par-moi')).toBe(false);
    expect(reservationProposable('soi-meme')).toBe(false);
    expect(reservationProposable('inconnue')).toBe(true);
  });

  it('et elle disparaît AVEC un motif, jamais en silence', () => {
    // *Un geste retiré sans un mot se cherche* (D104).
    expect(CLE_DU_MOTIF_DE_RESERVATION_RETIREE).toBeTruthy();
  });
});

describe('⑤ les clés CALCULÉES existent dans les quatre dictionnaires', () => {
  const dictionnaires = [
    ['mobile fr', join(MOBILE, 'messages/fr/blocage.json')],
    ['mobile en', join(MOBILE, 'messages/en/blocage.json')],
    ['site fr', join(WEB, 'messages/fr/blocage.json')],
    ['site en', join(WEB, 'messages/en/blocage.json')],
  ] as const;

  function valeur(arbre: unknown, chemin: string): unknown {
    return chemin.split('.').reduce<unknown>((noeud, clef) => {
      if (noeud === null || typeof noeud !== 'object') return undefined;
      return (noeud as Record<string, unknown>)[clef];
    }, arbre);
  }

  it.each(dictionnaires)('%s porte chaque conséquence', (_nom, chemin) => {
    /**
     * Angle mort que ni `tsc` (un gabarit se type toujours), ni le contrôle
     * i18n de la CI (il compare FR et EN **entre eux**, donc deux dictionnaires
     * également faux passent), ni le harnais (aucun rendu) ne couvre.
     *
     * Une clé absente ferait lire à l'Expéditeur le CHEMIN de la clé — le
     * défaut de D83.
     */
    const arbre: unknown = JSON.parse(lire(chemin));
    const toutes: Consequence[] = [...CE_QUE_LE_BLOCAGE_FAIT, ...CE_QUE_LE_BLOCAGE_NE_FAIT_PAS];
    for (const c of toutes) {
      expect(typeof valeur(arbre, cleDeLaConsequence(c))).toBe('string');
    }
  });

  it.each(dictionnaires)('%s porte les deux clés nommées du module', (_nom, chemin) => {
    const arbre: unknown = JSON.parse(lire(chemin));
    expect(typeof valeur(arbre, CLE_DU_MOTIF_DE_RESERVATION_RETIREE)).toBe('string');
    expect(typeof valeur(arbre, CLE_DE_LA_LISTE_VIDE)).toBe('string');
  });

  it('et la garde se garde : le compte des conséquences est non nul', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(CE_QUE_LE_BLOCAGE_FAIT.length + CE_QUE_LE_BLOCAGE_NE_FAIT_PAS.length).toBeGreaterThanOrEqual(5);
  });
});

describe('⑥ les deux copies du module sont la MÊME', () => {
  it('octet pour octet', () => {
    // Dixième paire dupliquée à dessein : *un `import` à travers une frontière
    // de projet est une dépendance de BUILD* (D93), et le harnais du téléphone
    // se mettrait à construire le site.
    const ici = lire(join(MOBILE, 'src/lib/blocage-de-membre.ts'));
    const la = lire(join(WEB, 'src/lib/blocage-de-membre.ts'));
    expect(la).toBe(ici);
  });

  it('et le module reste PUR — aucun import, sinon les deux harnais le refusent', () => {
    const source = lire(join(MOBILE, 'src/lib/blocage-de-membre.ts'));
    expect(/^\s*import\s/m.test(source)).toBe(false);
  });
});

describe('⑦ les écrans branchent ce que le serveur sert — dans les deux sens', () => {
  it('le téléphone sait LIRE `blockedByMe`, sur le profil ET sur le trajet', () => {
    /**
     * D102, septième fois nommée : un champ servi que la projection du client
     * jette meurt au `JSON.parse`. D101 avait ajouté l'autre sens — ce que
     * chaque front peut ÉMETTRE. On demande les deux ici.
     */
    expect(lire(join(MOBILE, 'src/lib/api/public-user.api.ts'))).toContain('blockedByMe');
    expect(lire(join(MOBILE, 'src/lib/api/trip.api.ts'))).toContain('blockedByMe');
  });

  it('et le serveur le SERT, sur les deux routes', () => {
    expect(lire(join(RACINE, 'apps/auth-service/src/controller/user-public.controller.ts'))).toContain('blockedByMe');
    expect(lire(join(RACINE, 'apps/trip-service/src/controllers/trip.controller.ts'))).toContain('blockedByMe');
  });

  it('la page d’un membre monte les DEUX recours', () => {
    // Le téléphone n'en offrait aucun : `report.title.USER` était traduit
    // depuis D68 pour un geste qu'aucun écran n'offrait.
    const ecran = lire(join(MOBILE, 'src/app/user/[slug].tsx'));
    expect(ecran).toContain('<ReportSheet');
    expect(ecran).toContain('<FeuilleDeBlocage');
    expect(ecran).toContain('targetType="USER"');
  });

  it('et la lecture ORIENTÉE est la seule que le serveur utilise pour afficher', () => {
    /**
     * `affaireBloquee` et `membresEcartesPour` sont bidirectionnelles parce
     * qu'elles servent à REFUSER, où le refus doit être identique des deux
     * côtés. Les deux DTO publics doivent passer par `blocagePose`, orientée :
     * *une lecture qui refuse et une lecture qui affiche n'ont pas le même
     * droit de savoir.*
     */
    for (const f of [
      'apps/auth-service/src/controller/user-public.controller.ts',
      'apps/trip-service/src/controllers/trip.controller.ts',
    ]) {
      // On vise l'APPEL, pas le nom : une ligne d'`import` suffirait à
      // satisfaire un `toContain`, et un contre-essai a pris la version web
      // de cette fiche en faute exactement là — *on vise un usage, jamais une
      // orthographe*, sixième fois ce mois-ci.
      const code = lire(join(RACINE, f)).replace(/^\s*import[\s\S]*?;\s*$/gm, '');
      expect(/\bblocagePose\s*\(/.test(code)).toBe(true);
      expect(code).not.toContain('affaireBloquee(');
    }
  });
});

describe('⑧ l’ordre de la liste', () => {
  it('le plus RÉCENT d’abord — on vient défaire ce qu’on vient de faire', () => {
    const items = [
      { slug: 'a', bloqueLe: '2026-12-01T10:00:00.000Z' },
      { slug: 'b', bloqueLe: '2026-12-06T10:00:00.000Z' },
      { slug: 'c', bloqueLe: '2026-11-15T10:00:00.000Z' },
    ];
    expect(ordonnerLesBlocages(items, (m) => m.bloqueLe).map((m) => m.slug)).toEqual(['b', 'a', 'c']);
  });

  it('ne MUTE pas son entrée', () => {
    // Un tri en place sur une liste venue d'un état React provoque des rendus
    // qui ne se voient pas en test unitaire mais se voient à l'écran.
    const items = [
      { slug: 'a', bloqueLe: '2026-12-01T10:00:00.000Z' },
      { slug: 'b', bloqueLe: '2026-12-06T10:00:00.000Z' },
    ];
    ordonnerLesBlocages(items, (m) => m.bloqueLe);
    expect(items.map((m) => m.slug)).toEqual(['a', 'b']);
  });

  it('et une date vide ne jette rien — elle finit simplement en queue', () => {
    const items = [
      { slug: 'vide', bloqueLe: '' },
      { slug: 'date', bloqueLe: '2026-12-06T10:00:00.000Z' },
    ];
    expect(ordonnerLesBlocages(items, (m) => m.bloqueLe).map((m) => m.slug)).toEqual(['date', 'vide']);
  });
});
