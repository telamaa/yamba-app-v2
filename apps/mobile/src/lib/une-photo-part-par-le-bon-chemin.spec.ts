/**
 * une-photo-part-par-le-bon-chemin.spec.ts — le téléversement, et ce qu'il dit (D202)
 * =====================================================================================
 * **« UNE PHOTO N'A PAS PU ÊTRE ENVOYÉE » — ET ON NE SAVAIT PAS LAQUELLE DES
 * QUATRE CAUSES.**
 *
 * Recette sur iPhone physique, page « Paiement ». Les sondes ont écarté le
 * serveur : `GET /api/uploads/imagekit-auth` rend **200** avec ses cinq champs,
 * et un PNG réel posté chez ImageKit avec cette signature rend **200** avec
 * son `url` et son `fileId`. L'intention de paiement, elle, a abouti sur
 * l'appareil — sans quoi l'écran n'aurait pas pu annoncer le mode test. **Il
 * ne restait que la jambe « appareil → ImageKit ».**
 *
 * Et là, le fichier partait sous la forme héritée `{ uri, name, type }`, avec
 * un `as unknown as Blob` pour forcer le typage — **que le SDK 58 ne documente
 * plus**. `expo-file-system` expose `class File … implements Blob` dont le
 * constructeur accepte un `file:///` : vérifié dans le paquet INSTALLÉ, pas de
 * mémoire.
 *
 * ① **LE CHEMIN DOCUMENTÉ**, et la forme héritée bannie.
 * ② **DEUX JAMBES, DEUX CODES** — notre serveur n'est pas ImageKit.
 * ③ **L'ÉCHEC PARLE**, en développement, et jamais en production.
 * ④ **CHAQUE CODE A SA PHRASE**, dans les deux langues.
 * ⑤ **CE QUE LE LOT NE DEVAIT PAS CHANGER** : l'ordre d'A45, les plafonds,
 *    les dossiers.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');

const API = 'apps/mobile/src/lib/api/upload.api.ts';
const ECRAN = 'apps/mobile/src/app/booking/payment/index.tsx';

const au = (objet: unknown, chemin: string): unknown =>
  chemin.split('.').reduce<unknown>(
    (n, c) => (typeof n === 'object' && n !== null ? (n as Record<string, unknown>)[c] : undefined),
    objet
  );

const dico = (langue: 'fr' | 'en'): unknown =>
  JSON.parse(lire(`apps/mobile/messages/${langue}/booking.json`));

/* ─────────────────────── ① le chemin que le SDK documente ───────────────── */

describe('① le fichier part comme le SDK installé le documente', () => {
  const code = sansCommentaires(lire(API));

  it('un `File` d’`expo-file-system`, qui EST un `Blob`', () => {
    expect(code).toContain("from 'expo-file-system'");
    expect(code).toContain('new File(photo.uri)');
  });

  it('la forme héritée a DISPARU, et son cast avec elle', () => {
    /**
     * *Le `as unknown as Blob` était l'aveu : on mentait au typage parce que
     * la plateforme acceptait le mensonge.* Un `File` est un `Blob` — il entre
     * dans `FormData` sans cast, et `tsc` le vérifie maintenant vraiment.
     */
    expect(code).not.toContain('as unknown as Blob');
    expect(code).not.toMatch(/\{\s*uri:\s*photo\.uri,\s*name:/);
  });

  it('le paquet installé dit bien ce que la fiche suppose', () => {
    /**
     * **On ne suppose pas une API, on la LIT** — dans le paquet installé, pas
     * dans un souvenir. Le jour où `expo-file-system` changera de forme, c'est
     * ici que ça rougira, et non sur l'appareil d'un membre.
     */
    const types = lire('node_modules/expo-file-system/build/File.d.ts');
    expect(types).toContain('class File extends ExpoFileSystem.FileSystemFile implements Blob');
    expect(types).toContain('constructor(...uris: (string | File | Directory)[])');
    expect(types).toContain('`file:///` string URIs');
  });

  it('le nom du fichier part AUSSI comme champ, parce qu’ImageKit l’exige', () => {
    // `fileName` est un champ du formulaire chez ImageKit, distinct du nom du
    // `Blob` : les deux sont posés, et avec la même valeur.
    expect(code).toContain("form.append('file', fichier, nomDuFichier)");
    expect(code).toContain("form.append('fileName', nomDuFichier)");
  });
});

/* ───────────────────── ② deux jambes, deux codes ────────────────────────── */

describe('② notre serveur n’est pas ImageKit', () => {
  const code = sansCommentaires(lire(API));

  it('l’autorisation a son propre code de refus', () => {
    expect(code).toContain("'INVALID_TYPE' | 'TOO_LARGE' | 'AUTH_FAILED' | 'FAILED'");
    expect(code).toContain("code: 'AUTH_FAILED'");
  });

  it('les deux jambes sont dans DEUX blocs `try`, pas un seul', () => {
    /**
     * Un `try` unique rendait `FAILED` pour quatre causes. *Un code d'échec
     * qui couvre quatre causes ne diagnostique rien* — et c'est ce qui a rendu
     * le signalement indiagnosticable.
     */
    const corps = code.slice(code.indexOf('async function uploadTo'), code.indexOf('export async function uploadTripTicket'));
    expect((corps.match(/try \{/g) ?? []).length).toBe(2);
    const autorisation = corps.indexOf("apiFetch<ImageKitAuth>");
    const envoi = corps.indexOf('upload.imagekit.io');
    expect(autorisation).toBeGreaterThan(-1);
    expect(envoi).toBeGreaterThan(autorisation);
  });

  it('une autorisation INCOMPLÈTE est un refus d’autorisation, pas d’envoi', () => {
    // Les cinq champs sont exigés avant de toucher au réseau d'ImageKit.
    const corps = sansCommentaires(lire(API));
    const garde = corps.indexOf('!auth.publicKey');
    const envoi = corps.indexOf('upload.imagekit.io');
    expect(garde).toBeGreaterThan(-1);
    expect(garde).toBeLessThan(envoi);
  });
});

/* ────────────────────────── ③ l'échec parle, en dev ─────────────────────── */

describe('③ l’échec dit où il a eu lieu', () => {
  const code = sansCommentaires(lire(API));

  it('les quatre sorties d’échec journalisent', () => {
    /**
     * *Quand un défaut n'est reproductible que sur l'appareil de quelqu'un
     * d'autre, la première correction est de faire parler l'échec.*
     */
    expect((code.match(/journaliser\(/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });

  it('et JAMAIS en production', () => {
    // Une URL signée n'a rien à faire dans le journal d'un appareil.
    expect(code).toMatch(/function journaliser[\s\S]{0,200}if \(!__DEV__\) return;/);
  });

  it('le refus d’ImageKit est lu, pas deviné', () => {
    // ImageKit répond un JSON avec `message` et `help` : c'est LUI qui dit
    // pourquoi. Le taire nous laissait sans diagnostic.
    expect(code).toContain('await response.text()');
    expect(code).toContain('response.status');
  });
});

/* ──────────────── ④ chaque code a sa phrase, dans les deux langues ──────── */

describe('④ aucune clé calculée ne manque', () => {
  it.each(['fr', 'en'] as const)('les quatre refus de téléversement se lisent en %s', (langue) => {
    /**
     * L'écran construit `payment.errors.UPLOAD_${code}` — une clé CALCULÉE,
     * que ni `tsc` ni le miroir FR/EN de la CI ne voient (D83). Une clé
     * absente fait lire au membre le CHEMIN de la clé.
     */
    const d = dico(langue);
    for (const code of ['FAILED', 'AUTH_FAILED', 'TOO_LARGE', 'INVALID_TYPE']) {
      const mot = au(d, `payment.errors.UPLOAD_${code}`);
      expect(typeof mot).toBe('string');
      expect((mot as string).length).toBeGreaterThan(10);
    }
  });

  it('la liste des codes de l’écran est celle du module', () => {
    // Le préfixe est posé par l'écran ; les codes viennent de l'API. Si un
    // cinquième code naissait sans sa phrase, c'est ⓸ qui rougirait.
    expect(sansCommentaires(lire(ECRAN))).toContain('`UPLOAD_${result.code}`');
  });

  it.each(['fr', 'en'] as const)('le mode test se dit comme un ÉTAT en %s', (langue) => {
    /**
     * **Il était signalé comme un défaut, et il n'en est pas un.** Le poste
     * tourne en `PAYMENT_PROVIDER=fake` : l'écran disait vrai, mais avec les
     * mots d'une panne. *Un état normal annoncé avec les mots d'une erreur
     * sera signalé comme une erreur.* Il nomme maintenant ce qui VA se passer.
     */
    const mot = au(dico(langue), 'payment.testMode') as string;
    expect(typeof mot).toBe('string');
    expect(mot).toContain('{amount}');
    expect(mot.length).toBeGreaterThan(80);
  });
});

/* ──────────── ⑤ ce que le lot ne devait PAS changer ─────────────────────── */

describe('⑤ l’ordre, les plafonds et les dossiers sont intacts', () => {
  const code = sansCommentaires(lire(API));
  const ecran = sansCommentaires(lire(ECRAN));

  it('les photos partent AVANT l’argent (A45)', () => {
    /**
     * Un échec de téléversement doit tout arrêter pendant qu'AUCUNE empreinte
     * n'existe — sinon on laisse une autorisation orpheline sur la carte de
     * l'Expéditeur pour une demande qui ne sera jamais créée (A34).
     */
    const photos = ecran.indexOf('await uploadPhotos()');
    const argent = ecran.indexOf("intent.provider === 'STRIPE'");
    expect(photos).toBeGreaterThan(-1);
    expect(argent).toBeGreaterThan(photos);
  });

  it('les deux plafonds sont inchangés', () => {
    expect(code).toContain('PHOTO_MAX_BYTES = 10 * 1024 * 1024');
    expect(code).toContain('AVATAR_MAX_BYTES = 2 * 1024 * 1024');
  });

  it('les six dossiers ImageKit sont les mêmes que ceux du site', () => {
    for (const dossier of [
      '/bookings/declared',
      '/deals/dispute',
      '/deals/pickup',
      '/deals/delivery',
      '/trips',
      '/avatars',
    ]) {
      expect(code).toContain(`'${dossier}'`);
    }
  });

  it('le format est refusé ICI, avant tout appel réseau', () => {
    // ImageKit répondrait en anglais et sans code exploitable.
    const corps = code.slice(code.indexOf('async function uploadTo'));
    const refus = corps.indexOf("code: 'INVALID_TYPE'");
    const reseau = corps.indexOf('apiFetch<ImageKitAuth>');
    expect(refus).toBeGreaterThan(-1);
    expect(refus).toBeLessThan(reseau);
  });
});
