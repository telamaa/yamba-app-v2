/**
 * devenir-voyageur/adresse.tsx — l'adresse du profil Voyageur (R21.1, D274)
 * ================================================================================
 * **SIXIÈME ÉCRAN SERVI PAR `CityPicker`**, après la recherche, la publication,
 * le profil, le pays et le lieu d'échange. Il n'en diffère que par le genre
 * demandé au relais (`adresses`) et par ce qu'il fait du choix — *un sixième
 * écran de saisie qui ressemble aux cinq autres sans être le même, c'est la
 * sixième occasion de diverger* (D233).
 *
 * ── LA SAISIE LIBRE RESTE OUVERTE, ET C'EST UN GARDE QUI ME L'A APPRIS ──────
 * Premier jet : `accepteLaSaisieLibre={false}`, au motif que la règle du profil
 * exige une **ville** et qu'une adresse tapée n'en porte pas. Le raisonnement
 * était juste et la conclusion fausse — `une-alerte-se-cree-ici.spec.ts` exige
 * que la saisie libre ne soit coupée QU'À UN seul endroit, celui de l'alerte.
 *
 * La doctrine du dépôt est plus forte que mon raisonnement : R16.2 et R16.3 ont
 * ouvert une porte de sortie **partout** où une adresse peut manquer au relais,
 * et *un écran qui n'a pas de sortie est un écran dont on ne peut plus sortir*
 * (D104). Couper la saisie ici laisserait sans recours quiconque habite une
 * adresse que Google ne connaît pas.
 *
 * **C'est donc la RÈGLE qui refuse, pas l'écran** : une adresse tapée arrive
 * sans ville, et `fautesDuProfil` rend `adresseSansVille` — une faute DISTINCTE
 * de « adresse manquante », avec son propre message (« cette adresse n'a pas de
 * ville : choisis-en une dans la liste »). Le membre voit sa saisie prise en
 * compte, puis on lui dit précisément ce qui manque. *Refuser à la saisie et
 * refuser à la règle ne disent pas la même chose au membre.*
 */
import { useCallback } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { CityPicker, type VilleSaisie } from '@/components/city-picker';
import { useTopInset } from '@/hooks/use-top-inset';
import { fetchPlaceDetails } from '@/lib/api/places.api';
import { revenir } from '@/lib/revenir';
import { deposerLAdresse } from '@/lib/voyageur-brouillon';

export default function AdresseDuVoyageurScreen() {
  const t = useTranslations('voyageur');
  const tp = useTranslations('publish');
  const locale = useLocale();
  const topInset = useTopInset();

  const choisir = useCallback(
    (ville: VilleSaisie, contexte: { jetonDeSession: string }) => {
      // Le LIBELLÉ d'abord, puis on se referme : c'est ce que le membre vient de
      // lire et de toucher. Le détail enrichit la mémoire après la fermeture —
      // *faire patienter sur un réseau lent pour un confort, c'est payer deux
      // fois* (D233).
      /**
       * **D250 — une adresse TAPÉE s'écrit en entier, et sans réseau.** Elle
       * porte déjà ce que le membre a voulu dire ; il n'y a rien à enrichir, et
       * `lat`/`lng` restent nuls à dessein — *on ne géocode pas pour combler,
       * le géocodage rendrait le centre de la ville, une coordonnée plausible
       * et fausse* (D240 ①).
       *
       * Elle n'aura pas de `city`, donc la règle la refusera avec son message
       * propre. C'est voulu : l'écran prend la saisie, la règle explique.
       */
      if (ville.adresse !== null) {
        deposerLAdresse({
          formattedAddress: ville.adresse.formattedAddress,
          placeId: null,
          city: ville.adresse.city,
          lat: null,
          lng: null,
        });
        revenir();
        return;
      }

      deposerLAdresse({ formattedAddress: ville.ville, placeId: ville.placeId || null });
      revenir();

      if (!ville.placeId) return;
      void fetchPlaceDetails(ville.placeId, locale, contexte.jetonDeSession)
        .then((detail) => {
          if (detail === null) return;
          deposerLAdresse({
            formattedAddress: detail.formattedAddress,
            placeId: ville.placeId,
            lat: detail.lat,
            lng: detail.lng,
            streetLine1: detail.streetLine1 ?? null,
            city: detail.city || null,
            region: detail.region ?? null,
            postalCode: detail.postalCode ?? null,
            country: detail.country ?? null,
            countryCode: detail.countryCode ?? null,
          });
        })
        .catch(() => undefined);
    },
    [locale]
  );

  return (
    <CityPicker
      title={t('adresseEcran.titre')}
      placeholder={t('adresseEcran.indice')}
      initial=""
      topInset={topInset}
      genre="adresses"
      textes={{
        back: tp('back'),
        clear: tp('city.clear'),
        noResult: tp('places.pickNoResult'),
        unavailable: tp('city.unavailable'),
        unavailableStrict: tp('city.unavailableStrict'),
        retry: tp('city.retry'),
        useTyped: (nom) => tp('places.pickUseTyped', { place: nom }),
      }}
      onCloseAction={revenir}
      onPickAction={choisir}
    />
  );
}
