/**
 * use-choix-du-billet.ts — choisir UN billet et l'envoyer (D129).
 * ================================================================
 * Le geste existait déjà, écrit dans `publish-trip/review.tsx` : permission,
 * photothèque, téléversement vers ImageKit. D129 lui donne un SECOND appelant
 * — redéposer un billet refusé depuis « Mes trajets » — et la règle du dépôt
 * est alors sans ambiguïté : deux copies divergent (D110, A224 lot 4), donc le
 * geste descend ici et les deux écrans l'appellent.
 *
 * CE HOCHET NE CONNAÎT AUCUN DICTIONNAIRE. Le refus de permission remonte à
 * l'appelant (`onRefus`), qui a ses propres mots — reprise fidèle de
 * `usePhotos` (D115), qui l'avait déjà raison.
 *
 * Il ne connaît pas non plus la SUITE : `review.tsx` range le document dans
 * son brouillon, « Mes trajets » l'attache à un trajet déjà publié. Le hook
 * rend le document et s'arrête — une fonction qui fait les deux finirait par
 * décider pour les deux.
 */
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

import { uploadTripTicket, type DocumentTeleverse, type UploadFailureCode } from '@/lib/api/upload.api';

export function useChoixDuBillet({ onRefus }: { onRefus: () => void }) {
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<UploadFailureCode | null>(null);

  const choisir = useCallback(async (): Promise<DocumentTeleverse | null> => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      onRefus();
      return null;
    }
    const choix = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (choix.canceled) return null;
    const asset = choix.assets[0];
    if (!asset) return null;

    setErreur(null);
    setEnvoiEnCours(true);
    const resultat = await uploadTripTicket({
      uri: asset.uri,
      mimeType: asset.mimeType ?? null,
      fileName: asset.fileName ?? null,
      sizeBytes: asset.fileSize ?? null,
    });
    setEnvoiEnCours(false);
    if (resultat.ok) return resultat.document;
    setErreur(resultat.code);
    return null;
  }, [onRefus]);

  return { choisir, envoiEnCours, erreur };
}
