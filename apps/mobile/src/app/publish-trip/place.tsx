/**
 * publish-trip/place.tsx — L'ADRESSE D'UN LIEU D'ÉCHANGE (D233, lot 3d).
 * =========================================================================
 * Le lieu se TAPAIT : un champ libre de 120 caractères, dans lequel chacun
 * écrivait ce qu'il voulait — une rue, un terminal, un étage. Deux
 * conséquences, et D232 n'en a corrigé qu'une : le texte était publié (fermé
 * en 3c), **et rien ne disait à quelle ville il appartenait**, donc rien ne
 * pouvait dire qu'un lieu de départ était à l'autre bout du monde.
 *
 * ── MÊME ÉCRAN QUE LA VILLE, AUTRE GENRE ────────────────────────────────────
 * `CityPicker` sert déjà quatre écrans (recherche, publication, profil, pays).
 * Celui-ci est le cinquième, et ne diffère que par le GENRE demandé au relais
 * (`adresses`) et par ce qu'on fait du choix. *Un cinquième écran de saisie
 * qui ressemble aux quatre autres sans être le même, c'est la cinquième
 * occasion de diverger.*
 *
 * ── CE QUE LE CHOIX RAMÈNE, ET OÙ ÇA VA ─────────────────────────────────────
 *   `label`       le nom du lieu          → PUBLIC (D232)
 *   `addressLine` l'adresse formatée      → jamais publique
 *   `city`        la ville du lieu        → sert la cohérence, jamais publique
 *   `lat` / `lng` ses coordonnées         → jamais publiques
 *   `placeId`     son identifiant Google  → jamais public
 *
 * **Le nom est posé TOUT DE SUITE, le reste quand le détail arrive.** L'écran
 * ne l'attend pas : il se referme avec le nom, et le détail enrichit le
 * brouillon après — un écran dépilé n'empêche pas d'enrichir une mémoire de
 * module (même règle que `city.tsx`, D111 ter). *Faire patienter sur un réseau
 * lent pour un CONFORT, c'est payer deux fois : l'attente, et l'échec
 * possible.*
 */
import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { useLocale, useTranslations } from 'use-intl';

import { CityPicker, type VilleSaisie } from '@/components/city-picker';
import { useTopInset } from '@/hooks/use-top-inset';
import { fetchPlaceDetails } from '@/lib/api/places.api';
import { getPublishDraft, setPublishDraft, usePublishDraft } from '@/lib/publish-draft';
import type { LieuBrouillon } from '@/lib/publish-trip';
import { revenir } from '@/lib/revenir';

export default function PublishPlaceScreen() {
  const { bloc, index } = useLocalSearchParams<{ bloc?: string; index?: string }>();
  const champ: 'lieuxRemise' | 'lieuxLivraison' =
    bloc === 'livraison' ? 'lieuxLivraison' : 'lieuxRemise';
  // Un index illisible vaut ZÉRO : le lieu principal est celui qu'on règle le
  // plus souvent, et un écran qui ne saurait pas quoi régler ne doit pas
  // s'ouvrir sur rien.
  const rang = Number.parseInt(index ?? '0', 10);
  const position = Number.isInteger(rang) && rang >= 0 ? rang : 0;

  const t = useTranslations('publish');
  const locale = useLocale();
  const topInset = useTopInset();
  const draft = usePublishDraft();
  const lieu = draft[champ][position] ?? null;

  /**
   * L'écriture passe par une RELECTURE du brouillon (`getPublishDraft`), pas
   * par la copie fermée dans ce rendu : le détail arrive **après** la
   * fermeture de l'écran, et la copie d'alors serait périmée.
   */
  const ecrire = useCallback(
    (patch: Partial<LieuBrouillon>) => {
      const courant = getPublishDraft()[champ];
      if (courant[position] === undefined) return;
      setPublishDraft({
        [champ]: courant.map((l, i) => (i === position ? { ...l, ...patch } : l)),
      } as never);
    },
    [champ, position]
  );

  const choisir = useCallback(
    (ville: VilleSaisie, contexte: { jetonDeSession: string }) => {
      /**
       * **D250 — une adresse TAPÉE s'écrit en entier, et sans réseau.**
       * Elle porte déjà la rue, la ville et le pays : il n'y a rien à
       * enrichir, et `lat`/`lng` restent nuls à dessein — *on ne géocode pas
       * pour combler, le géocodage rendrait le centre de la ville, une
       * coordonnée plausible et fausse* (D240 ①).
       */
      if (ville.adresse !== null) {
        ecrire({
          label: ville.libelle,
          placeId: null,
          addressLine: ville.adresse.formattedAddress,
          city: ville.adresse.city,
          lat: null,
          lng: null,
        });
        revenir();
        return;
      }

      // Le NOM d'abord : c'est ce que l'utilisateur vient de lire et de toucher.
      ecrire({ label: ville.ville, placeId: ville.placeId || null });
      revenir();

      if (!ville.placeId) return;
      void fetchPlaceDetails(ville.placeId, locale, contexte.jetonDeSession)
        .then((detail) => {
          if (detail === null) return;
          // LA RÉPONSE EN RETARD EST JETÉE si le lieu a changé entre-temps —
          // deux choix rapprochés, deux réponses, et celle d'avant écraserait
          // celle d'après (même règle que `city.tsx`).
          if (getPublishDraft()[champ][position]?.placeId !== ville.placeId) return;
          ecrire({
            addressLine: detail.formattedAddress,
            city: detail.city || null,
            lat: detail.lat,
            lng: detail.lng,
          });
        })
        .catch(() => undefined);
    },
    [champ, ecrire, locale, position]
  );

  return (
    <CityPicker
      title={t('places.pickTitle')}
      placeholder={t('places.pickPlaceholder')}
      initial={lieu?.label ?? ''}
      topInset={topInset}
      // D233 — le genre fait toute la différence avec les quatre autres écrans :
      // rue, bâtiment, point d'intérêt, gare, aéroport.
      genre="adresses"
      textes={{
        back: t('back'),
        clear: t('city.clear'),
        noResult: t('places.pickNoResult'),
        unavailable: t('city.unavailable'),
        unavailableStrict: t('city.unavailableStrict'),
        retry: t('city.retry'),
        useTyped: (nom) => t('places.pickUseTyped', { place: nom }),
      }}
      onCloseAction={revenir}
      onPickAction={choisir}
    />
  );
}
