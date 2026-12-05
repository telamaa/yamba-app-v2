/**
 * upload.api.ts — les photos montent chez ImageKit (A45, D42).
 * =============================================================
 * Le serveur ne reçoit JAMAIS le fichier : il signe une autorisation courte
 * (`GET /uploads/imagekit-auth`, authentifiée), l'appareil envoie l'image
 * directement à ImageKit, et seule l'URL revient dans `POST /deals`. C'est
 * exactement ce que fait le site (`useImageKitUpload`) — la clé privée reste
 * côté serveur, le binaire ne traverse pas le gateway.
 *
 * Deux usages, deux dossiers : les photos du colis DÉCLARÉ (tunnel de
 * réservation) et les PREUVES d'un signalement (A73). Le dossier est le seul
 * paramètre qui change — la signature, elle, ne le mentionne pas.
 *
 * ORDRE IMPOSÉ PAR A45 : les photos partent AVANT l'autorisation bancaire.
 * Un échec de téléversement doit tout arrêter pendant qu'aucune empreinte
 * n'existe — sinon on laisse une autorisation orpheline sur la carte de
 * l'Expéditeur pour une demande qui ne sera jamais créée (A34).
 *
 * ── D202 — LE FICHIER PART COMME LE SDK LE DOCUMENTE, ET PLUS AUTREMENT ─────
 * Ce fichier disait : *« il n'y a pas d'objet `File`. `FormData` accepte
 * `{ uri, name, type }` »*, avec un `as unknown as Blob` pour forcer le
 * typage. **C'était vrai, ça ne l'est plus.** Expo SDK 58
 * (`expo-file-system@58.0.15`, React Native 0.88) expose
 * `class File … implements Blob`, dont le constructeur accepte explicitement
 * « an array of: `file:///` string URIs » — vérifié dans le paquet INSTALLÉ,
 * pas de mémoire. Le motif hérité n'est plus documenté nulle part dans le
 * SDK 58.
 *
 * *Un commentaire qui décrit l'état d'une plateforme se périme avec elle*, et
 * le `as unknown as Blob` était l'aveu : on mentait au typage parce que la
 * plateforme acceptait le mensonge. Un `File` est un `Blob` — il entre dans
 * `FormData` sans cast.
 *
 * `expo-image-picker` ne garantit toujours NI le type MIME NI le nom : quand
 * ils manquent, on les déduit de l'extension de l'URI, et un format inconnu
 * est refusé ICI plutôt que par ImageKit, qui répondrait en anglais et sans
 * code exploitable.
 *
 * ── ET L'ÉCHEC DIT ENFIN OÙ IL A EU LIEU ────────────────────────────────────
 * `uploadTo` réduisait **quatre** causes à un seul `FAILED` : l'autorisation
 * refusée par NOTRE serveur, des champs manquants, un refus d'ImageKit, un
 * corps sans `url`. Le membre lisait la même phrase et nous ne pouvions rien
 * diagnostiquer d'un signalement. *Quand un défaut n'est reproductible que sur
 * l'appareil de quelqu'un d'autre, la première correction est de faire parler
 * l'échec.*
 */
import { File } from 'expo-file-system';

import { apiFetch } from './client';

/** Les formats que le site accepte déjà pour une photo de colis. */
const PHOTO_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/heic',
  'image/heif',
  'image/webp',
];

/** Spec §3.4 — 10 Mo par photo, comme sur le site. */
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_MAX_MB = Math.round(PHOTO_MAX_BYTES / (1024 * 1024));

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
};

type ImageKitAuth = {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  urlEndpoint: string;
};

/**
 * Ce que l'écran doit pouvoir DIRE à l'Expéditeur — jamais un message brut.
 *
 * **D202 — `AUTH_FAILED` est neuf, et il sépare deux jambes.** `FAILED`
 * couvrait aussi le refus de NOTRE serveur à signer l'autorisation ; les deux
 * n'appellent ni le même diagnostic ni la même phrase. Le site les distingue
 * depuis toujours (`useImageKitUpload`) : le téléphone rattrape.
 */
export type UploadFailureCode = 'INVALID_TYPE' | 'TOO_LARGE' | 'AUTH_FAILED' | 'FAILED';

export type UploadablePhoto = {
  uri: string;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
};

/**
 * **`fileId` est rendu, et il ne l'était pas (D178 lot 2b).** `uploadTo` le
 * jetait, si bien que `uploadTripTicket` recopiait **quarante-cinq lignes** de
 * téléversement pour le seul plaisir de le garder — et l'avatar en aurait fait
 * une troisième copie.
 *
 * *Un champ jeté par une fonction partagée se paie en copies de cette fonction.*
 * Les appelants qui ne s'en servent pas ne changent pas d'une ligne.
 */
export type UploadResult =
  | { ok: true; url: string; fileId: string }
  | { ok: false; code: UploadFailureCode };

/**
 * Un DOCUMENT (billet) : le serveur en veut plus qu'une URL — il garde le
 * `fileId` d'ImageKit pour pouvoir supprimer le fichier avec le document
 * (`DELETE /trips/:id/documents/:docId`). Une URL seule laisserait des
 * fichiers orphelins chez le prestataire, facturés et jamais relus.
 */
export type DocumentTeleverse = {
  url: string;
  fileId: string;
  name: string;
  mimeType: string;
  sizeBytes: number | null;
};

export type DocumentUploadResult =
  | { ok: true; document: DocumentTeleverse }
  | { ok: false; code: UploadFailureCode };

/** « …/IMG_4312.HEIC » → « heic ». Vide si l'URI n'en porte pas. */
function extensionOf(uri: string): string {
  const withoutQuery = uri.split('?')[0];
  const lastDot = withoutQuery.lastIndexOf('.');
  return lastDot === -1 ? '' : withoutQuery.slice(lastDot + 1).toLowerCase();
}

function resolveMimeType(photo: UploadablePhoto): string | null {
  const declared = photo.mimeType?.toLowerCase();
  if (declared && PHOTO_MIME_TYPES.includes(declared)) return declared;
  return MIME_BY_EXTENSION[extensionOf(photo.uri)] ?? null;
}

function resolveFileName(photo: UploadablePhoto, mimeType: string): string {
  if (photo.fileName) return photo.fileName;
  const extension = extensionOf(photo.uri) || mimeType.split('/')[1] || 'jpg';
  return `yamba-${Date.now()}.${extension}`;
}

/** Les deux dossiers ImageKit de Yamba, les mêmes que ceux du site. */
const FOLDER_DECLARED = '/bookings/declared';
const FOLDER_DISPUTE = '/deals/dispute';
/** Les PREUVES d'inspection, à la prise en charge (D115). Mêmes dossiers que le site. */
const FOLDER_PICKUP = '/deals/pickup';
const FOLDER_DELIVERY = '/deals/delivery';
/** Le MÊME dossier que le site (`useImageKitUpload("/trips")`) : deux fronts,
 *  un seul rangement — un administrateur qui cherche un billet n'a pas à
 *  savoir par quel appareil il est arrivé. */
const FOLDER_TRIP = '/trips';
/** Le même dossier que le site (`useImageKitUpload("/avatars")`). */
const FOLDER_AVATAR = '/avatars';

/**
 * **Ce que l'échec a vraiment dit** — en développement seulement.
 *
 * Quatre causes rendaient le même code et la même phrase. Le membre, lui,
 * n'a pas besoin de plus ; **nous**, si : un signalement venu d'un appareil
 * qu'on n'a pas sous la main ne se diagnostique qu'avec ce que le serveur
 * distant a répondu. Même motif que `places.api.ts`, et jamais en production
 * — une URL signée n'a rien à faire dans un journal d'appareil.
 */
function journaliser(quoi: string, detail: unknown): void {
  if (!__DEV__) return;
  console.warn(`[upload] ${quoi} :`, detail);
}

/**
 * Téléverse UNE photo et rend son URL publique. Ne lève jamais : l'appelant
 * est au milieu d'un parcours d'argent, il a besoin d'un code à traduire, pas
 * d'une exception à rattraper.
 */
async function uploadTo(
  photo: UploadablePhoto,
  folder: string,
  /**
   * Le plafond de CET appel. Un avatar n'est pas une photo de litige : le site
   * en refuse au-delà de 2 Mo, et les deux fronts doivent refuser au même
   * endroit — sinon le téléphone envoie 8 Mo que le serveur accepte et que la
   * page du site n'aurait jamais laissés passer.
   */
  maxBytes: number = PHOTO_MAX_BYTES
): Promise<UploadResult> {
  const mimeType = resolveMimeType(photo);
  if (!mimeType) return { ok: false, code: 'INVALID_TYPE' };
  if (photo.sizeBytes !== null && photo.sizeBytes > maxBytes) {
    return { ok: false, code: 'TOO_LARGE' };
  }

  const nomDuFichier = resolveFileName(photo, mimeType);

  /**
   * **① L'AUTORISATION — notre serveur.** Séparée de la suite : son échec
   * n'est pas celui d'ImageKit, et le confondre a coûté un signalement qu'on
   * ne pouvait pas diagnostiquer.
   */
  let auth: ImageKitAuth;
  try {
    auth = await apiFetch<ImageKitAuth>('/uploads/imagekit-auth');
  } catch (erreur) {
    journaliser('autorisation refusée par le serveur', erreur);
    return { ok: false, code: 'AUTH_FAILED' };
  }
  if (!auth.publicKey || !auth.token || !auth.signature || !auth.expire) {
    journaliser('autorisation incomplète', auth);
    return { ok: false, code: 'AUTH_FAILED' };
  }

  /** **② LE FICHIER — ImageKit.** */
  try {
    /**
     * **D202 — un `File` d'`expo-file-system`, qui EST un `Blob`.**
     *
     * Le constructeur accepte un `file:///` (doc du paquet installé). Il
     * remplace la forme héritée `{ uri, name, type }`, que le SDK 58 ne
     * documente plus — et le `as unknown as Blob` qu'elle imposait.
     */
    const fichier = new File(photo.uri);

    const form = new FormData();
    form.append('file', fichier, nomDuFichier);
    form.append('fileName', nomDuFichier);
    form.append('publicKey', auth.publicKey);
    form.append('signature', auth.signature);
    form.append('expire', String(auth.expire));
    form.append('token', auth.token);
    form.append('useUniqueFileName', 'true');
    form.append('folder', folder);

    // Pas d'en-tête `content-type` : `fetch` doit poser lui-même la frontière
    // multipart. L'écrire à la main casse l'envoi (frontière absente).
    const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      body: form,
    });
    if (!response.ok) {
      // ImageKit répond un JSON avec `message` et `help` : c'est LUI qui dit
      // pourquoi, et le taire nous laisse sans diagnostic.
      journaliser(`ImageKit a refusé (HTTP ${response.status})`, await response.text().catch(() => ''));
      return { ok: false, code: 'FAILED' };
    }

    const body = (await response.json()) as { url?: string; fileId?: string };
    // Les DEUX champs sont exigés : une URL sans `fileId` interdirait d'effacer
    // le fichier plus tard, et laisserait un orphelin facturé chez le
    // prestataire.
    if (typeof body.url !== 'string' || typeof body.fileId !== 'string') {
      journaliser('réponse ImageKit sans url ou fileId', body);
      return { ok: false, code: 'FAILED' };
    }
    return { ok: true, url: body.url, fileId: body.fileId };
  } catch (erreur) {
    journaliser('envoi vers ImageKit interrompu', erreur);
    return { ok: false, code: 'FAILED' };
  }
}

/**
 * LE BILLET du Voyageur (D111) — il ouvre le badge « Voyage vérifié » après
 * validation par Yamba.
 *
 * Même chemin que les photos (autorisation courte signée par le serveur, le
 * binaire va directement chez ImageKit), mais le retour garde le `fileId` :
 * `POST /trips/:id/documents` l'exige, et c'est lui qui permettra d'effacer
 * le fichier le jour où le document est retiré.
 */
export async function uploadTripTicket(photo: UploadablePhoto): Promise<DocumentUploadResult> {
  const mimeType = resolveMimeType(photo);
  if (!mimeType) return { ok: false, code: 'INVALID_TYPE' };

  const resultat = await uploadTo(photo, FOLDER_TRIP);
  if (!resultat.ok) return { ok: false, code: resultat.code };

  return {
    ok: true,
    document: {
      url: resultat.url,
      fileId: resultat.fileId,
      name: resolveFileName(photo, mimeType),
      mimeType,
      sizeBytes: photo.sizeBytes,
    },
  };
}

/**
 * L'AVATAR du membre (D178 lot 2b). Le serveur revérifie que l'URL appartient à
 * notre compte ImageKit (D42) : le client ne peut pas déclarer n'importe quelle
 * image, et c'est pour cela que `fileId` et `url` partent ensemble.
 *
 * **Le plafond est celui du site**, 2 Mo : deux fronts qui refusent à deux
 * tailles différentes, c'est un membre qui réussit sur l'un et échoue sur
 * l'autre sans comprendre pourquoi.
 */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MAX_MB = Math.round(AVATAR_MAX_BYTES / (1024 * 1024));

export function uploadAvatar(photo: UploadablePhoto): Promise<UploadResult> {
  return uploadTo(photo, FOLDER_AVATAR, AVATAR_MAX_BYTES);
}

/** Une photo du colis DÉCLARÉ, au moment de créer la réservation (A45). */
export function uploadDeclaredPhoto(photo: UploadablePhoto): Promise<UploadResult> {
  return uploadTo(photo, FOLDER_DECLARED);
}

/**
 * Une PREUVE de signalement (A73, D42). Dossier séparé à dessein : les
 * photos d'un litige sont des pièces d'un dossier de médiation, pas des
 * photos de colis — elles ne se rangent pas avec elles, et l'admin les lit
 * par ce chemin.
 */
export function uploadDisputePhoto(photo: UploadablePhoto): Promise<UploadResult> {
  return uploadTo(photo, FOLDER_DISPUTE);
}

/**
 * Une photo d'INSPECTION, prise au moment de la prise en charge (D115).
 *
 * Dossier identique à celui du site (`/deals/pickup`) : ces photos sont
 * lues par la fiche de l'Expéditeur et, le cas échéant, par un dossier de
 * médiation — deux dossiers ImageKit pour la même preuve rendraient une
 * moitié des réservations illisible selon le front qui les a créées.
 */
export function uploadPickupPhoto(photo: UploadablePhoto): Promise<UploadResult> {
  return uploadTo(photo, FOLDER_PICKUP);
}

/** Une photo de REMISE, optionnelle (D116, A76) : le code prouve la remise, la photo prouve l'état. */
export function uploadDeliveryPhoto(photo: UploadablePhoto): Promise<UploadResult> {
  return uploadTo(photo, FOLDER_DELIVERY);
}
