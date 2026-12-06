import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  CHAMPS_DE_LA_DECLARATION,
  PREUVE_DE_CHAQUE_POINT,
  POINTS_A_PROUVER,
  declarationAComparer,
  laDeclarationEstVide,
  pointsSansPreuve,
  type DeclarationDuColis,
} from '@/lib/declaration-a-comparer';
import { POINTS_INSPECTION } from '@/lib/prise-en-charge';

/**
 * declaration-a-comparer.spec.ts — on ne demande pas de comparer ce qu'on ne
 * montre pas (D241).
 * ========================================================================
 * La ⑤ est celle qui compte : elle confronte les cinq points d'inspection à
 * leurs preuves, et le TÉLÉPHONE au SITE. Le défaut de départ n'était pas une
 * règle fausse — c'était un écran qui demandait de signer.
 */
const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

const PLEINE: DeclarationDuColis = {
  colis: 'CLOTHES_TEXTILE',
  poidsKg: 5,
  valeurDeclareeCents: 12_000,
  description: 'Deux robes et une paire de chaussures',
  photos: ['https://ik.imagekit.io/a.jpg'],
  lieuDeRemise: 'Gare de Lyon',
};
const VIDE: DeclarationDuColis = {
  colis: null,
  poidsKg: null,
  valeurDeclareeCents: null,
  description: null,
  photos: [],
  lieuDeRemise: null,
};

describe('① la référence de comparaison, dans l’ordre', () => {
  it('les six champs, dans l’ordre du site', () => {
    // *Deux fronts qui montrent les mêmes champs dans deux ordres différents
    // est exactement le défaut de D99 bis.*
    expect(declarationAComparer(PLEINE).map((l) => l.champ)).toEqual([
      'categorie',
      'poids',
      'valeur',
      'description',
      'photos',
      'lieu',
    ]);
    expect(CHAMPS_DE_LA_DECLARATION).toEqual([
      'categorie',
      'poids',
      'valeur',
      'description',
      'photos',
      'lieu',
    ]);
  });

  it('un champ ABSENT est retiré, jamais rendu vide', () => {
    // *Une étiquette suivie d'un tiret n'informe personne et occupe la place de
    // ce qui informe* — et cet écran tient dans une main, debout.
    expect(declarationAComparer(VIDE)).toEqual([]);
    expect(laDeclarationEstVide(VIDE)).toBe(true);
    expect(laDeclarationEstVide(PLEINE)).toBe(false);
  });

  it('chaque ligne porte sa valeur, typée', () => {
    const par = Object.fromEntries(declarationAComparer(PLEINE).map((l) => [l.champ, l]));
    expect(par.categorie).toEqual({ champ: 'categorie', cle: 'CLOTHES_TEXTILE' });
    expect(par.poids).toEqual({ champ: 'poids', kg: 5 });
    expect(par.valeur).toEqual({ champ: 'valeur', cents: 12_000 });
    expect(par.photos).toEqual({ champ: 'photos', urls: ['https://ik.imagekit.io/a.jpg'] });
    expect(par.lieu).toEqual({ champ: 'lieu', nom: 'Gare de Lyon' });
  });
});

describe('② ce qui ne s’affiche PAS, et pourquoi', () => {
  it('un poids ou une valeur NON FINIS ne s’affichent pas', () => {
    // *Un « NaN kg » au moment de peser un colis est pire qu'un silence.*
    for (const bancal of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(declarationAComparer({ ...VIDE, poidsKg: bancal })).toEqual([]);
      expect(declarationAComparer({ ...VIDE, valeurDeclareeCents: bancal })).toEqual([]);
    }
  });

  it('un poids à ZÉRO ou négatif ne s’affiche pas — ce n’est pas un colis', () => {
    expect(declarationAComparer({ ...VIDE, poidsKg: 0 })).toEqual([]);
    expect(declarationAComparer({ ...VIDE, poidsKg: -3 })).toEqual([]);
  });

  it('une valeur déclarée à ZÉRO S’AFFICHE — c’est une déclaration, pas une absence', () => {
    // L'Expéditeur a dit « ça ne vaut rien », et c'est une information pour qui
    // engage sa responsabilité. La différence de traitement avec le poids est
    // donc DÉLIBÉRÉE : lire les deux lignes ensemble le montre.
    expect(declarationAComparer({ ...VIDE, valeurDeclareeCents: 0 })).toEqual([
      { champ: 'valeur', cents: 0 },
    ]);
    expect(declarationAComparer({ ...VIDE, valeurDeclareeCents: -1 })).toEqual([]);
  });

  it('les textes blancs et les URL vides sont retirés', () => {
    expect(declarationAComparer({ ...VIDE, colis: '   ' })).toEqual([]);
    expect(declarationAComparer({ ...VIDE, description: '  ' })).toEqual([]);
    expect(declarationAComparer({ ...VIDE, lieuDeRemise: ' ' })).toEqual([]);
    expect(declarationAComparer({ ...VIDE, photos: ['', '  '] })).toEqual([]);
  });

  it('une photo vide au milieu de deux bonnes ne laisse pas de trou', () => {
    expect(declarationAComparer({ ...VIDE, photos: ['a', '', 'b'] })).toEqual([
      { champ: 'photos', urls: ['a', 'b'] },
    ]);
  });

  it('les textes sont ÉBARBÉS', () => {
    expect(
      declarationAComparer({ ...VIDE, description: '  Deux robes  ' })[0]
    ).toEqual({ champ: 'description', texte: 'Deux robes' });
  });
});

describe('③ chaque point d’inspection a sa PREUVE', () => {
  it('les cinq points, et aucun de plus', () => {
    expect(POINTS_A_PROUVER).toHaveLength(5);
    expect(Object.keys(PREUVE_DE_CHAQUE_POINT).sort()).toEqual([...POINTS_A_PROUVER].sort());
  });

  it('chaque preuve est un champ RÉEL de la déclaration', () => {
    // Une preuve qui nomme un champ inexistant serait une case qu'on ne peut
    // jamais justifier — et personne ne le saurait.
    for (const champ of Object.values(PREUVE_DE_CHAQUE_POINT)) {
      expect(CHAMPS_DE_LA_DECLARATION).toContain(champ);
    }
  });

  it('une déclaration PLEINE ne laisse aucun point sans preuve', () => {
    expect(pointsSansPreuve(PLEINE)).toEqual([]);
  });

  it('elle NOMME les points sans preuve, au lieu de dire oui ou non', () => {
    // Même raison que `manquesDeLaPriseEnCharge` (D115) : l'écran doit pouvoir
    // dire ce qui manque. Ici il s'en sert pour nuancer son invite, jamais pour
    // bloquer — *un colis refusé faute d'une photo de déclaration, c'est un
    // Expéditeur puni pour une donnée manquante côté serveur.*
    expect(pointsSansPreuve(VIDE).sort()).toEqual([...POINTS_A_PROUVER].sort());
    expect(pointsSansPreuve({ ...VIDE, photos: ['a'] }).sort()).toEqual([
      'CONTENT_MATCHES',
      'NO_FORBIDDEN',
      'WEIGHT_OK',
    ]);
  });

  it('les deux photos prouvent DEUX points — l’emballage se regarde', () => {
    expect(PREUVE_DE_CHAQUE_POINT.PACKAGING_OK).toBe('photos');
    expect(PREUVE_DE_CHAQUE_POINT.ITEMS_IDENTIFIED).toBe('photos');
  });

  it('la valeur et le lieu ne prouvent AUCUN point — ils servent autre chose', () => {
    // La valeur engage une responsabilité, le lieu répond à « suis-je au bon
    // endroit ? ». Les ranger comme des preuves ferait croire qu'ils cochent.
    expect(Object.values(PREUVE_DE_CHAQUE_POINT)).not.toContain('valeur');
    expect(Object.values(PREUVE_DE_CHAQUE_POINT)).not.toContain('lieu');
  });
});

describe('④ la liste des points est la MÊME que celle de la checklist', () => {
  it('recopiée, et confrontée — pas supposée', () => {
    // `prise-en-charge.ts` est la source : elle est elle-même confrontée au
    // contrat Zod par sa propre fiche. Deux listes de cinq codes qui divergent
    // d'un nom donneraient une case sans preuve, en silence.
    expect([...POINTS_A_PROUVER].sort()).toEqual([...POINTS_INSPECTION].sort());
  });
});

describe('⑤ LE BALAYAGE — l’écran MONTRE ce qu’il demande de comparer', () => {
  const ECRAN = readFileSync(join(MOBILE, 'src/app/deal/[id]/pickup.tsx'), 'utf8');

  it('l’écran lit la déclaration', () => {
    // Le défaut de départ, en une ligne : zéro occurrence de `parcel`,
    // `description`, `photoUrls` ou `declaredValue` dans cet écran, pendant
    // qu'il demandait de cocher « le contenu correspond à la déclaration ».
    expect(ECRAN).toContain('declarationAComparer');
    expect(ECRAN).toMatch(/demande\.description/);
    expect(ECRAN).toMatch(/demande\.valeurDeclareeCents/);
    expect(ECRAN).toMatch(/demande\.photosDeclarees/);
    expect(ECRAN).toMatch(/demande\.lieuDeRemise/);
  });

  it('ET LA RÉFÉRENCE PASSE AVANT LA CHECKLIST — on regarde, puis on coche', () => {
    // L'ordre est la règle : une référence placée APRÈS les cases se lit après
    // les avoir cochées, c'est-à-dire jamais.
    const iReference = ECRAN.indexOf('declarationAComparer');
    const iChecklist = ECRAN.indexOf("t('checklistTitle')");
    expect(iReference).toBeGreaterThan(-1);
    expect(iChecklist).toBeGreaterThan(-1);
    expect(iReference).toBeLessThan(iChecklist);
  });

  it('et le SITE montre les mêmes champs — il les montrait déjà', () => {
    /**
     * `PickupDeclaredCard.tsx` servait la catégorie, le poids, la valeur
     * déclarée, la description ET les photos, avec une invite à comparer, et
     * sur grand écran la carte reste collée au défilement. La divergence
     * n'était pas « le site en fait moins » : c'était **le téléphone, l'écran
     * où le geste se fait réellement**, qui en faisait moins.
     *
     * On lit le fichier plutôt que de l'importer (D93) — et on vise des
     * CHAMPS, jamais une tournure.
     */
    const carte = readFileSync(
      join(WEB, 'src/components/carrier/deal/views/pickup/PickupDeclaredCard.tsx'),
      'utf8'
    );
    for (const champ of ['category', 'weightKg', 'declaredValue', 'description', 'photos']) {
      expect(carte).toContain(champ);
    }
  });
});

describe('⑥ LES CLÉS CALCULÉES EXISTENT DANS LES DEUX LANGUES', () => {
  /**
   * `t(`declared.${ligne.champ}`)` est une clé **calculée** : ni `tsc` (un
   * gabarit se type toujours) ni le contrôle i18n de la CI (il compare FR et EN
   * entre EUX, donc deux dictionnaires également incomplets passent) ne la
   * voient. Une clé absente ferait lire **le chemin de la clé** au Voyageur,
   * debout, au moment de décider s'il prend un colis — le défaut de D83.
   */
  const dictionnaire = (langue: 'fr' | 'en') =>
    JSON.parse(readFileSync(join(MOBILE, `messages/${langue}/pickup.json`), 'utf8')) as Record<
      string,
      unknown
    >;

  it('chaque champ affiché a son étiquette, en FR et en EN', () => {
    for (const langue of ['fr', 'en'] as const) {
      const declared = dictionnaire(langue).declared as Record<string, string> | undefined;
      expect(declared).toBeDefined();
      for (const champ of CHAMPS_DE_LA_DECLARATION) {
        // `photos` n'a pas d'étiquette : la rangée de vignettes se lit seule.
        if (champ === 'photos') continue;
        expect(typeof (declared as Record<string, string>)[champ]).toBe('string');
        expect((declared as Record<string, string>)[champ].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('et les six textes de la section aussi', () => {
    for (const langue of ['fr', 'en'] as const) {
      const d = dictionnaire(langue);
      for (const cle of [
        'declaredTitle',
        'declaredTitleNoName',
        'declaredWhy',
        'declaredKg',
        'declaredPhoto',
        'declaredPhotoClose',
      ]) {
        expect(typeof d[cle]).toBe('string');
      }
    }
  });

  it('les gabarits portent LEURS variables — un `{name}` absent rend une phrase tronquée', () => {
    for (const langue of ['fr', 'en'] as const) {
      const d = dictionnaire(langue) as Record<string, string>;
      expect(d.declaredTitle).toContain('{name}');
      // D108 — le gabarit porte `{weight}`, un nombre DÉJÀ formaté dans la
      // langue du lecteur : un `{kg}` nu laisserait `toString()` écrire « 1.5 »
      // en français. Une fiche du dépôt refuse tout `{kg}` dans un dictionnaire.
      expect(d.declaredKg).toContain('{weight}');
      expect(d.declaredPhoto).toContain('{rang}');
      expect(d.declaredPhoto).toContain('{total}');
      // Et la version SANS nom n'en porte pas : elle sert quand on ne l'a pas.
      expect(d.declaredTitleNoName).not.toContain('{name}');
    }
  });
});
