/**
 * use-photos.ts — choisir, téléverser, réessayer (D115).
 * ========================================================
 * Le collage entre `expo-image-picker`, ImageKit et l'état pur de
 * `lib/photos.ts`. Tout ce qui se DÉCIDE est dans le module pur ; ici il
 * n'y a que des effets.
 *
 * **D218 — LE GESTE NATIF EST DESCENDU DANS `@/lib/choix-dimages`**, seul
 * importateur d'`expo-image-picker` du dépôt. Il portait la permission par
 * source, les deux lancements et l'identité locale ; « Le contenu », qui ne
 * téléverse pas, avait besoin du geste SANS l'étagère. *Quand deux écrans
 * partagent un geste mais pas un état, c'est le geste qui descend.*
 *
 * Ce hook garde ce qui lui appartient : l'étagère, le téléversement en vol et
 * le réessai. (Son geste venait de `report.tsx`, qui l'avait déjà raison — et
 * que D218 rebranche enfin dessus.)
 *
 * Le refus de permission remonte à l'appelant (`onRefus`) : il a ses propres
 * mots, et ce hook n'a pas à connaître de dictionnaire.
 */
import { useCallback, useRef, useState } from 'react';

import { choisirDesImages, type SourceDImage } from '@/lib/choix-dimages';

import {
  ajouterPhotos,
  marquerPhoto,
  reessayerPhoto,
  retirerPhoto,
  type PhotoLocale,
  type ResultatTeleversement,
} from '@/lib/photos';

/** Le vocabulaire du geste, réexporté : les appelants n'ont pas à bouger. */
export type SourcePhoto = SourceDImage;

type UploadablePhoto = {
  uri: string;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
};

export function usePhotos({
  max,
  televerser,
  onRefus,
}: {
  max: number;
  televerser: (photo: UploadablePhoto) => Promise<ResultatTeleversement>;
  onRefus: (source: SourcePhoto) => void;
}) {
  const [photos, setPhotos] = useState<readonly PhotoLocale[]>([]);

  /**
   * Le MIROIR de l'état, pour lire sans rendre.
   *
   * Sans lui, on serait tenté de lire l'état DANS un `setPhotos(avant => …)`
   * et d'y lancer les téléversements au passage. Un « updater » doit être
   * PUR : React peut le rejouer (mode strict), et un effet qui s'y glisse
   * part deux fois. C'est la règle CQS que ce dépôt a payée en D83 — une
   * lecture qui écrit provoque « Cannot update a component while rendering
   * a different component ».
   */
  const courant = useRef<readonly PhotoLocale[]>([]);
  const poser = useCallback((suite: readonly PhotoLocale[]) => {
    courant.current = suite;
    setPhotos(suite);
  }, []);

  const envoyer = useCallback(
    (id: string, photo: UploadablePhoto) => {
      void televerser(photo).then((resultat) => {
        poser(marquerPhoto(courant.current, id, resultat));
      });
    },
    [televerser, poser]
  );

  const choisir = useCallback(
    async (source: SourcePhoto) => {
      // Le nombre de places est relu APRÈS l'attente de la permission : l'état
      // capturé à l'entrée de la fonction serait périmé. Le geste rend
      // `annule` quand il n'en reste aucune.
      const issue = await choisirDesImages({
        source,
        places: () => Math.max(0, max - courant.current.length),
      });
      if (issue.issue === 'refus') {
        onRefus(issue.source);
        return;
      }
      if (issue.issue === 'annule') return;

      const avant = courant.current;
      const apres = ajouterPhotos(avant, issue.images, max);
      poser(apres);

      // On n'envoie QUE ce qui vient d'entrer : `ajouterPhotos` écarte les
      // doublons et le trop-plein, et c'est LUI qui fait foi — recompter ici
      // serait une seconde règle, fausse un jour.
      const nouvelles = new Set(apres.slice(avant.length).map((p) => p.id));
      for (const candidate of issue.images) {
        if (nouvelles.has(candidate.id)) envoyer(candidate.id, candidate);
      }
    },
    [max, onRefus, envoyer, poser]
  );

  const retirer = useCallback(
    (id: string) => {
      poser(retirerPhoto(courant.current, id));
    },
    [poser]
  );

  const reessayer = useCallback(
    (id: string) => {
      const photo = courant.current.find((p) => p.id === id);
      if (photo === undefined) return;
      poser(reessayerPhoto(courant.current, id));
      envoyer(id, { uri: photo.uri, fileName: null, mimeType: null, sizeBytes: null });
    },
    [envoyer, poser]
  );

  return { photos, choisir, retirer, reessayer };
}
