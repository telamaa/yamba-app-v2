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
import { useCallback } from 'react';

import { useChoixDUneImage } from '@/hooks/use-choix-d-une-image';
import { uploadTripTicket, type DocumentTeleverse } from '@/lib/api/upload.api';

/**
 * **D178 lot 2b — LE GESTE EST DESCENDU D'UN ÉTAGE, et ce fichier n'en garde
 * que ce qui lui est propre : son téléversement.**
 *
 * L'appel à `expo-image-picker` vit maintenant dans `use-choix-d-une-image.ts`,
 * parce que l'avatar du profil demandait le même geste avec un autre
 * téléversement. C'est la règle que l'en-tête ci-dessus avait déjà écrite,
 * appliquée à lui-même — et **ses deux appelants ne changent pas d'une ligne**.
 */
export function useChoixDuBillet({ onRefus }: { onRefus: () => void }) {
  const televerser = useCallback(async (photo: {
    uri: string;
    fileName: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
  }) => {
    const resultat = await uploadTripTicket(photo);
    return resultat.ok
      ? ({ ok: true, valeur: resultat.document } as const)
      : ({ ok: false, code: resultat.code } as const);
  }, []);

  // Un billet ne se recadre pas : on le photographie en entier.
  return useChoixDUneImage<DocumentTeleverse>({ televerser, onRefus });
}
