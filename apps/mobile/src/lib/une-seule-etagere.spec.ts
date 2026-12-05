import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * une-seule-etagere.spec.ts — UN GESTE PARTAGÉ, DES ÉTATS QUI NE LE SONT PAS (D218)
 * ==================================================================================
 * `choix-dimages.ts` importe `expo-image-picker` : le harnais
 * (`testEnvironment: node`) ne peut pas le charger. **Cette fiche lit donc la
 * SOURCE**, comme les cinq fiches de parité du dépôt — c'est la frontière A223,
 * et on déplace le code, pas la frontière.
 *
 * Elle garde trois choses que le typecheck ne voit pas :
 *   ① les propriétés du geste (permission par source, paramètres, paresse) ;
 *   ② que chaque appelant passe par lui, et **aucun à côté** ;
 *   ③ que « Le contenu » garde ce qui lui appartient — il ne téléverse pas, et
 *      sa règle du RANG n'a pas déménagé avec le geste.
 *
 * Le balayage « un seul importateur » vit dans `prise-en-charge.spec.ts` ④,
 * là où la dette était nommée et comptée depuis D115. *On ne déplace pas une
 * garde pour le plaisir de la rapprocher.*
 */

const SRC = resolve(__dirname, '..');

const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const lire = (relatif: string): string => readFileSync(resolve(SRC, relatif), 'utf8');
const code = (relatif: string): string => nu(lire(relatif));

const GESTE = 'lib/choix-dimages.ts';

describe('① le geste natif, et ce qu’il garantit', () => {
  it('la permission se demande AU GESTE, et séparément par source', () => {
    /**
     * Un écran qui réclame l'accès aux photos en s'ouvrant se fait refuser
     * (D115), et accepter l'appareil photo ne doit pas ouvrir toute la
     * photothèque. Les deux demandes sont donc distinctes et conditionnées par
     * la source.
     */
    const g = code(GESTE);
    expect(g).toContain('requestCameraPermissionsAsync');
    expect(g).toContain('requestMediaLibraryPermissionsAsync');
    expect(g).toMatch(/source === 'camera'\s*\?\s*await ImagePicker\.requestCameraPermissionsAsync/);
  });

  it('un refus et une annulation se RENDENT, ils ne lèvent pas', () => {
    // *Une erreur sert à signaler ce qui n'aurait pas dû arriver ; un refus de
    // permission et une annulation sont des réponses de l'utilisateur.*
    const g = code(GESTE);
    expect(g).toContain("{ issue: 'refus', source }");
    expect(g).toContain("{ issue: 'annule' }");
    expect(g).not.toMatch(/\bthrow\b/);
  });

  it('le nombre de places est relu APRÈS la permission, et c’est structurel', () => {
    /**
     * **LE PIÈGE QUE CE LOT A PAYÉ.** Un nombre calculé à l'appel serait périmé
     * le temps que l'utilisateur réponde à la boîte système — et un objet
     * d'arguments est évalué à l'APPEL, getter compris. D'où le type
     * `number | (() => number)` : la fonction n'est invoquée qu'après le
     * `granted`.
     *
     * La fiche vérifie l'ORDRE dans la source, parce que c'est lui qui porte la
     * garantie : l'évaluation doit venir après la ligne du refus.
     */
    const g = code(GESTE);
    expect(g).toContain('places?: number | (() => number)');
    const refus = g.indexOf("return { issue: 'refus', source }");
    const lecture = g.indexOf("typeof places === 'function' ? places()");
    const ouverture = g.indexOf('launchCameraAsync');
    expect(refus).toBeGreaterThan(-1);
    expect(lecture).toBeGreaterThan(refus);
    expect(ouverture).toBeGreaterThan(lecture);
  });

  it('les paramètres du sélecteur sont les mêmes pour tout le monde', () => {
    // Trois écrans les recopiaient à l'identique ; recopiés, ils finissent par
    // diverger sur la qualité ou le type accepté, là où personne ne regarde.
    const g = code(GESTE);
    expect(g).toContain('quality: 0.8');
    expect(g).toContain("mediaTypes: ['images']");
    expect(g).toContain('selectionLimit: libres');
    expect(g).toContain('allowsMultipleSelection: libres > 1');
  });

  it('l’identité locale est `assetId ?? uri`, et les métadonnées sont prises à la SÉLECTION', () => {
    // Au moment du téléversement, l'asset d'origine n'est plus là pour les
    // redonner — c'est le commentaire que les trois copies portaient déjà.
    const g = code(GESTE);
    expect(g).toContain('asset.assetId ?? asset.uri');
    for (const champ of ['fileName', 'mimeType', 'sizeBytes']) {
      expect(g).toContain(`${champ}:`);
    }
  });

  it('il ne téléverse pas, et ne connaît aucun dictionnaire', () => {
    // *Une fonction qui fait les deux finit par décider pour les deux* (D178).
    const g = code(GESTE);
    expect(g).not.toContain('upload');
    expect(g).not.toMatch(/\bt\(/);
    expect(g).not.toContain('Alert');
  });
});

describe('② chaque appelant passe par le geste', () => {
  const APPELANTS = [
    'hooks/use-photos.ts',
    'hooks/use-choix-d-une-image.ts',
    'app/booking/content.tsx',
  ] as const;

  it.each(APPELANTS)('%s l’appelle', (fichier) => {
    expect(code(fichier)).toContain('choisirDesImages');
  });

  it('et « Signalement » passe par l’étagère complète, dont il était l’origine', () => {
    /**
     * D115 a extrait `usePhotos` de CET écran sans l'y rebrancher. La fiche
     * épingle l'adoption, pas la ligne du jour : si l'étagère change de forme,
     * c'est son propre test qui le dira.
     */
    const r = code('app/shipment/[id]/report.tsx');
    expect(r).toContain('usePhotos');
    expect(r).toContain('PhotoShelf');
    expect(r).not.toContain('launchCameraAsync');
    expect(r).not.toContain('launchImageLibraryAsync');
  });

  it('les trois règles pures du signalement ne sont plus écrites deux fois', () => {
    /**
     * `ReportPhoto` était `PhotoLocale` au commentaire près, `photoSlotsLeft`
     * était `placesLibres`, `photosReady` était `photosPretes`.
     * *Une source de vérité qu'on n'importe pas est un commentaire* (D110).
     */
    const f = code('lib/report-form.ts');
    expect(f).toContain("from './photos'");
    expect(f).toContain('export type ReportPhoto = PhotoLocale;');
    expect(f).not.toContain('export function photoSlotsLeft');
    expect(f).not.toContain('export function photosReady');
  });
});

describe('③ ce que « Le contenu » garde, et pourquoi', () => {
  const contenu = (): string => code('app/booking/content.tsx');

  it('il ne téléverse pas : les photos entrent dans le brouillon', () => {
    /**
     * C'est la raison pour laquelle il ne peut PAS prendre `usePhotos`, qui
     * exige un `televerser` et tient son propre état. Les photos partent à
     * l'étape ⑦ du tunnel. *Quand deux écrans partagent un geste mais pas un
     * état, c'est le geste qui descend, pas l'état qui remonte.*
     */
    const c = contenu();
    expect(c).toContain('setBookingDraft({ photos:');
    expect(c).not.toContain('usePhotos');
    expect(c).not.toContain('upload');
  });

  it('la règle du RANG reste chez lui — elle n’a qu’un seul usager', () => {
    const c = contenu();
    expect(c).toContain("'DECLARED_CONTENT'");
    expect(c).toContain("'DECLARED_PACKAGED'");
    expect(c).toContain("'CUSTOM'");
    // Et elle n'a pas suivi le geste : le module partagé n'en sait rien.
    expect(code(GESTE)).not.toContain('DECLARED_');
  });

  it('le plafond de chaque écran reste le sien — trois limites métier', () => {
    /**
     * 5 pour le contenu et le signalement, 2 pour la remise. Les uniformiser
     * serait une décision de produit, pas une conséquence d'un partage de code.
     */
    expect(contenu()).toContain('MAX_PHOTOS = 5');
    expect(code('lib/report-form.ts')).toContain('PHOTOS_MAX = 5');
    expect(code('lib/prise-en-charge.ts')).toContain('PHOTOS_MAX = 5');
    expect(code('lib/remise.ts')).toMatch(/PHOTOS_REMISE_MAX\s*=\s*2/);
  });
});
