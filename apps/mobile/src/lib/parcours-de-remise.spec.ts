import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  ETAPES_DE_REMISE,
  etapeCourante,
  etapeEstFaite,
  etatDesEtapes,
  resumeDuVoyage,
  type EtatDuParcours,
} from './parcours-de-remise';

/**
 * parcours-de-remise.spec.ts — L'ORDRE, LE PLI, ET CE QUI N'EST PAS VERROUILLÉ (D219)
 * ====================================================================================
 * Ce que ces fiches tiennent :
 *   ① l'ORDRE — voyage, photo, code — et le code en DERNIER parce qu'il est
 *     irréversible ;
 *   ② une SEULE étape courante : c'est ce qui fait tenir l'écran sans défiler ;
 *   ③ **rien n'est verrouillé** — la photo est facultative (A76), et un
 *     parcours guidé propose un ordre sans inventer une obligation ;
 *   ④ le geste des jalons a quitté cet écran, et son résumé est resté.
 */

const MOBILE = resolve(__dirname, '../..');

const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const lire = (relatif: string): string => readFileSync(join(MOBILE, relatif), 'utf8');

function etat(extra: Partial<EtatDuParcours> = {}): EtatDuParcours {
  return {
    jalonsFaits: 3,
    jalonsEnTout: 3,
    aUnePhoto: false,
    photoPassee: false,
    chiffresSaisis: 0,
    chiffresAttendus: 6,
    ...extra,
  };
}

describe('① l’ordre, et pourquoi le code est en dernier', () => {
  it('les trois étapes sont dans l’ordre où elles se vivent', () => {
    expect([...ETAPES_DE_REMISE]).toEqual(['voyage', 'photo', 'code']);
  });

  it('le voyage est TOUJOURS fait — il appartient au passé quand l’écran s’ouvre', () => {
    /**
     * Même sans un seul cran posé : les jalons sont facultatifs et ne
     * conditionnent rien (`lib/jalons.ts`). *Une étape facultative qu'on
     * marque « non faite » devient une étape ratée.*
     */
    expect(etapeEstFaite('voyage', etat({ jalonsFaits: 0 }))).toBe(true);
    expect(etapeEstFaite('voyage', etat({ jalonsFaits: 3 }))).toBe(true);
  });

  it('sans photo ni code, c’est la PHOTO qui est courante — jamais le code', () => {
    // Le code confirme la remise, arme la fenêtre de vérification puis la
    // libération des fonds. *Une photo prise après documente une remise déjà
    // close.*
    expect(etapeCourante(etat())).toBe('photo');
  });

  it('une photo posée fait passer la main au code', () => {
    expect(etapeCourante(etat({ aUnePhoto: true }))).toBe('code');
  });

  it('« continuer sans photo » fait la même chose, sans photo', () => {
    expect(etapeCourante(etat({ photoPassee: true }))).toBe('code');
  });

  it('le code reste courant une fois saisi — c’est lui qui porte le geste final', () => {
    // L'écran n'est pas fini quand les six chiffres sont là : il reste à
    // valider. Replier l'étape du code cacherait ce qu'on vient de taper.
    expect(etapeCourante(etat({ aUnePhoto: true, chiffresSaisis: 6 }))).toBe('code');
  });
});

describe('② une seule étape courante', () => {
  it.each([
    [etat(), { voyage: 'faite', photo: 'courante', code: 'aVenir' }],
    [etat({ aUnePhoto: true }), { voyage: 'faite', photo: 'faite', code: 'courante' }],
    [etat({ photoPassee: true, chiffresSaisis: 6 }), { voyage: 'faite', photo: 'faite', code: 'courante' }],
  ])('les trois états sont cohérents', (entree, attendu) => {
    expect(etatDesEtapes(entree)).toEqual(attendu);
  });

  it('il n’y a JAMAIS deux étapes courantes', () => {
    // C'est la propriété qui fait tenir l'écran : *une seule action
    // principale à la fois.* Balayage de toutes les combinaisons.
    for (const aUnePhoto of [false, true])
      for (const photoPassee of [false, true])
        for (const chiffresSaisis of [0, 3, 6])
          for (const jalonsFaits of [0, 1, 3]) {
            const etats = etatDesEtapes(
              etat({ aUnePhoto, photoPassee, chiffresSaisis, jalonsFaits })
            );
            const courantes = Object.values(etats).filter((e) => e === 'courante');
            expect(courantes).toHaveLength(1);
          }
  });
});

describe('③ rien n’est verrouillé, et c’est une décision', () => {
  it('le module ne connaît aucun « verrouillé », « interdit » ni « désactivé »', () => {
    /**
     * **LA DEMANDE VOULAIT DES ÉTAPES VERROUILLÉES ; LE MÉTIER L'INTERDIT.**
     * La photo est FACULTATIVE (A76 : *« le code prouve la remise, la photo
     * prouve l'état »*). Mettre le code en garde derrière elle changerait une
     * règle métier. Et le dépôt refuse les boutons désactivés (A209).
     *
     * `aVenir` est un PLI, pas un refus — et c'est le seul mot que ce module
     * emploie.
     */
    const regle = nu(lire('src/lib/parcours-de-remise.ts'));
    expect(regle).not.toMatch(/verrouill|interdit|desactiv|désactiv|disabled|locked/i);
    expect(regle).toContain("'aVenir'");
  });

  it('l’écran n’a aucun bouton désactivé (A209)', () => {
    const ecran = nu(lire('src/app/deal/[id]/deliver.tsx'));
    expect(ecran).not.toMatch(/desactive=\{(?!false)/);
  });

  it('l’étape facultative porte son geste de sortie', () => {
    // Sans « Continuer sans photo », l'étape resterait courante et le
    // parcours n'avancerait jamais pour qui ne photographie pas.
    const ecran = nu(lire('src/app/deal/[id]/deliver.tsx'));
    expect(ecran).toContain("t('steps.photo.skip')");
    expect(ecran).toContain('setPhotoPassee(true)');
  });

  it('la remise reste possible sans photo ET sans aucun cran', () => {
    // Le parcours ne doit rien ajouter aux conditions d'envoi, qui vivent
    // dans `manquesDeLaRemise` — et qui ne mentionnent ni photo obligatoire
    // ni jalon.
    const regles = nu(lire('src/lib/remise.ts'));
    expect(regles).not.toContain('jalon');
    expect(regles).not.toContain('parcours');
  });
});

describe('④ le résumé du voyage', () => {
  it('il compte, il ne nomme pas — les mots sont au dictionnaire', () => {
    const regle = nu(lire('src/lib/parcours-de-remise.ts'));
    expect(regle).not.toMatch(/'[A-ZÀ-Ÿ][a-zà-ÿ]{4,}/);
  });

  it('trois sur trois : tout est raconté', () => {
    expect(resumeDuVoyage(etat())).toEqual({
      faits: 3,
      enTout: 3,
      tousPoses: true,
      aucunPose: false,
    });
  });

  it('aucun cran posé se distingue d’un cran posé', () => {
    expect(resumeDuVoyage(etat({ jalonsFaits: 0 })).aucunPose).toBe(true);
    expect(resumeDuVoyage(etat({ jalonsFaits: 1 })).aucunPose).toBe(false);
  });

  it('un compte aberrant ne produit pas « 7 crans sur 3 »', () => {
    // Le serveur peut servir un cran que l'app ne connaît pas encore ; le
    // résumé reste lisible plutôt que faux.
    expect(resumeDuVoyage(etat({ jalonsFaits: 7 })).faits).toBe(3);
    expect(resumeDuVoyage(etat({ jalonsFaits: -2 })).faits).toBe(0);
  });
});

describe('⑤ le geste a déménagé, le résumé est resté', () => {
  it('UN seul écran pose les crans, et ce n’est plus celui de la remise', () => {
    const porteurs: string[] = [];
    const descendre = (dossier: string) => {
      for (const e of readdirSync(join(MOBILE, dossier), { withFileTypes: true })) {
        const chemin = `${dossier}/${e.name}`;
        if (e.isDirectory()) descendre(chemin);
        else if (e.name.endsWith('.tsx') && lire(chemin).includes('confirmerLeJalon('))
          porteurs.push(chemin);
      }
    };
    descendre('src/app');
    expect(porteurs).toEqual(['src/app/deal/[id]/index.tsx']);
  });

  it('l’écran de remise lit le résumé et n’offre aucun geste de jalon', () => {
    const ecran = nu(lire('src/app/deal/[id]/deliver.tsx'));
    expect(ecran).toContain('resumeDuVoyage');
    expect(ecran).not.toContain('confirmerLeJalon');
    expect(ecran).not.toMatch(/JALONS\.map/);
  });

  it('l’ordre à l’écran est bien voyage, puis photo, puis code', () => {
    /**
     * *Une fiche doit épingler ce qui survit à un changement d'avis* : on
     * mesure l'ORDRE des trois étapes dans la source, pas leur mise en forme.
     */
    const ecran = nu(lire('src/app/deal/[id]/deliver.tsx'));
    const rangs = ['voyage', 'photo', 'code'].map((e) =>
      ecran.indexOf(`ouverte === '${e}'`)
    );
    expect(rangs.every((r) => r > -1)).toBe(true);
    expect([...rangs].sort((a, b) => a - b)).toEqual(rangs);
  });

  it('le manque OUVRE l’étape qu’il désigne (D211, rendu structurel)', () => {
    // « Le refus se lit où il se répare » : dans un parcours, amener à la
    // cause n'est plus un défilement, c'est un pli.
    const ecran = nu(lire('src/app/deal/[id]/deliver.tsx'));
    expect(ecran).toContain('designeeParLeManque');
    expect(ecran).toMatch(/designeeParLeManque \?\? etapeOuverte \?\? etapeCourante/);
  });
});
