/**
 * choix-dimages.ts — LE SEUL IMPORTATEUR D'`expo-image-picker` DU DÉPÔT (D218)
 * =============================================================================
 * Le geste natif « choisir une ou plusieurs images », et rien d'autre : ni
 * téléversement, ni état, ni dictionnaire. *Une fonction qui fait les deux
 * finit par décider pour les deux* (D178 lot 2b, écrit pour son jumeau).
 *
 * ── POURQUOI LE GESTE DESCEND ET PAS L'ÉTAT ─────────────────────────────────
 * Quatre écrans choisissent des images, et ils ne partagent PAS leur état :
 *
 *   · « Remise » et « Prise en charge » téléversent tout de suite et tiennent
 *     une étagère locale (`usePhotos`) ;
 *   · « Signalement » fait la même chose (c'est de lui que `usePhotos` a été
 *     extrait, D115) ;
 *   · « Le contenu » **ne téléverse pas** : les photos entrent dans le
 *     brouillon de réservation et partent à l'étape ⑦, et chacune reçoit un
 *     `context` métier dérivé de son RANG ;
 *   · le profil et le billet choisissent **une** image, avec recadrage.
 *
 * **Quand deux écrans partagent un geste mais pas un état, c'est le geste qui
 * descend, pas l'état qui remonte.** Forcer `usePhotos` sur « Le contenu »
 * aurait rendu immédiat un téléversement que le tunnel diffère exprès.
 *
 * ── CE QUI EST GARDÉ ICI, ET POURQUOI CHAQUE LIGNE ──────────────────────────
 * · **La permission se demande AU GESTE**, jamais au montage de l'écran — un
 *   écran qui réclame l'accès aux photos en s'ouvrant se fait refuser (D115) ;
 * · **et séparément par source** : accepter l'appareil photo ne doit pas
 *   ouvrir toute la photothèque ;
 * · **les métadonnées sont gardées DÈS la sélection** — au moment du
 *   téléversement, l'asset d'origine n'est plus là pour les redonner ;
 * · **l'identité locale est `assetId ?? uri`** : c'est elle qui empêche de
 *   téléverser deux fois la même image rechoisie dans la photothèque.
 *
 * Le refus de permission ne lève pas et n'affiche rien : il **se rend**.
 * L'appelant a ses mots, ce module n'a pas à connaître de dictionnaire.
 *
 * API lue dans `expo-image-picker` **installé** (`build/ImagePicker.d.ts`),
 * pas citée de mémoire (D202).
 */
import * as ImagePicker from 'expo-image-picker';

export type SourceDImage = 'camera' | 'photothèque';

/** Ce qu'une image choisie porte, et tout ce dont un téléversement a besoin. */
export type ImageChoisie = {
  /** `assetId` quand le système le donne, l'URI sinon. */
  id: string;
  uri: string;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
};

/**
 * Trois issues, et **aucune n'est une exception** : un refus de permission et
 * une annulation sont des réponses de l'utilisateur, pas des pannes.
 *
 * *Une erreur sert à signaler ce qui n'aurait pas dû arriver ; ici tout ce qui
 * arrive est prévu.*
 */
export type IssueDuChoix =
  | { issue: 'refus'; source: SourceDImage }
  | { issue: 'annule' }
  | { issue: 'images'; images: ImageChoisie[] };

export type OptionsDuChoix = {
  source: SourceDImage;
  /**
   * Le nombre de places restantes. `1` ferme la sélection multiple.
   *
   * **Une FONCTION quand l'appelant tient un état**, parce qu'elle n'est
   * appelée qu'APRÈS l'attente de la permission : un nombre calculé à l'appel
   * serait périmé le temps que l'utilisateur réponde à la boîte système. Le
   * code d'origine (`usePhotos`) le commentait déjà — ce paramètre rend la
   * précaution impossible à oublier au lieu de la confier au lecteur.
   */
  places?: number | (() => number);
  /**
   * Le recadrage carré. Un avatar est CARRÉ — le laisser libre donnerait une
   * pastille ronde qui coupe au hasard ; un billet ou un colis se photographie
   * en entier.
   */
  carre?: boolean;
};

function identite(asset: ImagePicker.ImagePickerAsset): string {
  return asset.assetId ?? asset.uri;
}

/**
 * Demande la permission de la source, ouvre le sélecteur natif, rend ce qui a
 * été choisi. Ne téléverse rien, ne retient rien.
 */
export async function choisirDesImages({
  source,
  places = 1,
  carre = false,
}: OptionsDuChoix): Promise<IssueDuChoix> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { issue: 'refus', source };

  // ICI, et pas avant : voir `places`.
  const libres = typeof places === 'function' ? places() : places;

  // Zéro place n'est pas une annulation de l'utilisateur, mais il n'y a rien à
  // ouvrir : on rend la même issue silencieuse plutôt qu'un quatrième cas.
  if (libres <= 0) return { issue: 'annule' };

  const recadrage = carre
    ? { allowsEditing: true, aspect: [1, 1] as [number, number] }
    : {};

  const resultat =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ quality: 0.8, ...recadrage })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.8,
          selectionLimit: libres,
          allowsMultipleSelection: libres > 1,
          ...recadrage,
        });
  if (resultat.canceled) return { issue: 'annule' };

  return {
    issue: 'images',
    images: resultat.assets.map((asset) => ({
      id: identite(asset),
      uri: asset.uri,
      fileName: asset.fileName ?? null,
      mimeType: asset.mimeType ?? null,
      sizeBytes: asset.fileSize ?? null,
    })),
  };
}
