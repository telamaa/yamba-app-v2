/**
 * use-choix-d-une-image.ts — choisir UNE image et l'envoyer (D178 lot 2b)
 * ========================================================================
 * **CE HOOK EST UNE GÉNÉRALISATION, PAS UNE NOUVEAUTÉ.** Le geste vivait dans
 * `use-choix-du-billet.ts` (D129), qui codait en dur son téléversement
 * (`uploadTripTicket`). L'avatar du profil demande exactement le même geste avec
 * un autre téléversement et un recadrage carré.
 *
 * L'en-tête de D129 avait déjà écrit la règle, et elle s'applique à son propre
 * fichier : *« deux copies divergent (D110, A224 lot 4), donc le geste descend
 * ici et les deux écrans l'appellent. »* Ce qui descend ici, cette fois, c'est
 * l'appel à `expo-image-picker` ; `useChoixDuBillet` devient une enveloppe de
 * trois lignes et **ses deux appelants ne changent pas d'une ligne**.
 *
 * Et c'est un balayage du dépôt qui l'a exigé : `prise-en-charge.spec.ts` ④
 * refuse qu'un écran appelle `launchImageLibraryAsync` hors de deux exceptions
 * nommées et comptées. *Un garde-fou qui force une factorisation au bon moment
 * vaut mieux qu'une note de dette.*
 *
 * ── CE QU'IL NE CONNAÎT PAS ─────────────────────────────────────────────────
 * Aucun dictionnaire (le refus de permission remonte par `onRefus`, l'appelant
 * a ses mots — reprise fidèle de `usePhotos`), et aucune SUITE : il rend le
 * résultat du téléversement et s'arrête. *Une fonction qui fait les deux finit
 * par décider pour les deux.*
 */
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

import type { UploadFailureCode } from '@/lib/api/upload.api';

/** Ce que l'appelant fournit : son téléversement, et sa façon de cadrer. */
export type ChoixDUneImage<T> = {
  /** Le téléversement propre à l'appelant — jamais choisi ici. */
  televerser: (photo: {
    uri: string;
    fileName: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
  }) => Promise<{ ok: true; valeur: T } | { ok: false; code: UploadFailureCode }>;
  onRefus: () => void;
  /**
   * Le recadrage. Un avatar est CARRÉ — le laisser libre donnerait une pastille
   * ronde qui coupe au hasard ; un billet ne se recadre pas, on le photographie
   * en entier.
   */
  carre?: boolean;
};

export function useChoixDUneImage<T>({ televerser, onRefus, carre = false }: ChoixDUneImage<T>) {
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<UploadFailureCode | null>(null);

  const choisir = useCallback(async (): Promise<T | null> => {
    // LA PERMISSION SE DEMANDE AU GESTE, jamais au montage : un écran qui
    // réclame l'accès aux photos en s'ouvrant se fait refuser (D115).
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      onRefus();
      return null;
    }
    const choix = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      ...(carre ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}),
    });
    if (choix.canceled) return null;
    const asset = choix.assets[0];
    if (!asset) return null;

    setErreur(null);
    setEnvoiEnCours(true);
    const resultat = await televerser({
      uri: asset.uri,
      mimeType: asset.mimeType ?? null,
      fileName: asset.fileName ?? null,
      sizeBytes: asset.fileSize ?? null,
    });
    setEnvoiEnCours(false);
    if (resultat.ok) return resultat.valeur;
    setErreur(resultat.code);
    return null;
  }, [carre, onRefus, televerser]);

  return { choisir, envoiEnCours, erreur };
}
