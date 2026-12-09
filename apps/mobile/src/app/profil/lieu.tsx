/**
 * profil/lieu.tsx — choisir son pays, puis sa ville (D178 lot 2b)
 * ================================================================
 * **UN SEUL ÉCRAN POUR LES DEUX CHAMPS**, paramétré par `?champ=pays|ville`.
 * Le geste est celui du dépôt depuis le lot « publier un trajet » : page pleine,
 * en-tête « ‹ Pays », saisie nue, suggestions dessous (`CityPicker`, A207) —
 * *ce dépôt a payé trois fois (D88/D97/A224) ce que coûte une SECONDE copie d'un
 * écran juste*, et il n'en fera pas une quatrième pour un champ de profil.
 *
 * Ce que cette route a de propre : ses mots, et **ce qu'elle fait du choix**.
 *
 * ── LA VILLE EST RESTREINTE AU PAYS, ET C'EST TOUT L'INTÉRÊT ────────────────
 * `pays` est passé au `CityPicker`, qui le relaie au relais Places
 * (`includedRegionCodes`). Et `genre` vaut `villes` : *un aéroport n'est pas un
 * lieu de vie*, alors que la recherche de trajets les veut — même composant,
 * deux usages, parce que le filtre est un PARAMÈTRE et pas une copie.
 */
import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { useLocale, useTranslations } from 'use-intl';

import { CityPicker, type VilleSaisie } from '@/components/city-picker';
import { useTopInset } from '@/hooks/use-top-inset';
import { fetchPlaceDetails } from '@/lib/api/places.api';
import { deposerLaVille, deposerLePays } from '@/lib/profil-brouillon';
import { revenir } from '@/lib/revenir';

export default function LieuDuProfilScreen() {
  const { champ, pays, valeur } = useLocalSearchParams<{
    champ?: string;
    /** Le code ISO du pays déjà choisi — la restriction de la ville. */
    pays?: string;
    /** La valeur courante, pour que l'écran s'ouvre sur ce qu'on modifie. */
    valeur?: string;
  }>();
  const cible: 'pays' | 'ville' = champ === 'ville' ? 'ville' : 'pays';

  const t = useTranslations('profil');
  const tc = useTranslations('search');
  const locale = useLocale();
  const topInset = useTopInset();

  const onPick = useCallback(
    (
      // D250 — le type du composant, et non une COPIE de sa forme : la copie
      // ignorait le champ qu'il venait d'ajouter. *Un type recopié est un type
      // qui va se taire* — et `tsc` l'a dit à la première lecture.
      lieu: VilleSaisie,
      contexte: { jetonDeSession: string }
    ) => {
      const nom = lieu.ville || lieu.libelle;

      /**
       * **LE CODE ISO DEMANDE LE DÉTAIL DU LIEU, et il n'est pas optionnel ici.**
       * `CityPicker` rend des TEXTES ; le code pays vient de
       * `fetchPlaceDetails`, appelé avec le MÊME jeton de session que
       * l'autocomplétion — sans quoi Google facture deux requêtes au lieu d'une
       * session (même motif que `publish-trip/city.tsx`).
       *
       * *Et le code est la SOURCE du lieu* (règle D131 : c'est lui qui permet de
       * retraduire le pays pour le lecteur), donc une saisie LIBRE sans
       * `placeId` ne peut pas produire un lieu valable. On dépose alors le nom
       * seul : l'écran Profil verra un pays sans code, dira « incomplet », et
       * n'enverra rien — plutôt que de laisser le serveur refuser.
       */
      if (cible === 'pays') {
        /**
         * **D250 — un pays CHOISI à la main est un pays connu.** La saisie
         * manuelle rend le code ISO, donc la branche « on dépose le nom seul
         * et l'écran dira incomplet » ne s'applique plus : c'était la
         * conséquence d'un texte sans code, pas d'une saisie sans réseau.
         */
        if (lieu.adresse?.countryCode != null) {
          deposerLePays(nom, lieu.adresse.countryCode);
          revenir();
          return;
        }
        if (lieu.placeId.length === 0) {
          deposerLePays(nom, '');
          revenir();
          return;
        }
        void fetchPlaceDetails(lieu.placeId, locale, contexte.jetonDeSession).then((details) => {
          deposerLePays(nom, details?.countryCode ?? '');
          revenir();
        });
        return;
      }

      /**
       * **LA VILLE NE DEMANDE AUCUN DÉTAIL, et c'est une suppression, pas un
       * oubli.** Le premier jet déposait la ville, revenait en arrière, PUIS
       * enrichissait le dépôt avec le pays de Google — une course : l'écran
       * Profil ramasse le dépôt à la reprise du focus, donc l'enrichissement
       * pouvait arriver après et s'appliquer au focus SUIVANT, avec un pays
       * périmé.
       *
       * On ne l'a pas synchronisée, on l'a rendue inutile : la ville est déjà
       * RESTREINTE au pays choisi (`includedRegionCodes`), donc son code pays ne
       * peut pas en différer. *Quand une donnée est redondante, la bonne
       * correction d'une course est de ne pas aller la chercher* — et c'est une
       * requête facturée en moins.
       */
      deposerLaVille(nom, lieu.placeId);
      revenir();
    },
    [cible, locale]
  );

  return (
    <CityPicker
      title={cible === 'ville' ? t('champs.ville') : t('champs.pays')}
      placeholder={cible === 'ville' ? t('champs.villeIndice') : t('champs.paysIndice')}
      initial={valeur ?? ''}
      topInset={topInset}
      genre={cible === 'ville' ? 'villes' : 'pays'}
      pays={cible === 'ville' ? (pays ?? null) : null}
      textes={{
        back: tc('back'),
        clear: tc('city.clear'),
        noResult: tc('city.noResult'),
        unavailable: tc('city.unavailable'),
        unavailableStrict: tc('city.unavailableStrict'),
        retry: tc('city.retry'),
        useTyped: (ville) => tc('city.useTyped', { city: ville }),
      }}
      onCloseAction={() => revenir()}
      onPickAction={onPick}
    />
  );
}
