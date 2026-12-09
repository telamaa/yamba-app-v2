/**
 * alerte/ville.tsx — choisir le départ ou l'arrivée d'une ALERTE (D197).
 * =======================================================================
 * Troisième route à monter `components/city-picker` après la recherche et la
 * publication — et c'est voulu : *ce dépôt a payé trois fois (D88/D97/A224) ce
 * que coûte une SECONDE copie d'un écran juste.* Cette route ne garde que ce
 * qui lui est propre : ses mots, et ce qu'elle fait du choix.
 *
 * ── CE QU'ELLE FAIT DU CHOIX, ET POURQUOI ELLE ATTEND ───────────────────────
 * Une suggestion de Google porte un libellé et un `placeId`. Elle ne porte
 * **pas** de code pays : `placeCountry()` lit un NOM de pays dans la ligne
 * secondaire, et c'est tout ce qu'une autocomplétion donne.
 *
 * Or le serveur EXIGE `countryCode` sur deux lettres
 * (`validateSavedRoutePayload`, auth-service), et les trois paliers
 * d'appariement d'une alerte reposent tous dessus — le `placeId` exact, les
 * codes ISO avec la ville normalisée, puis le pays avec un rayon de 50 km
 * (`saved-route-matching.helper.ts`). *Une ville sans code pays n'apparie
 * rien, et le serveur a raison de la refuser.*
 *
 * **Le premier jet de cette route tenait le détail pour un ENRICHISSEMENT** :
 * il enregistrait ce qu'il savait, refermait, et complétait après coup. C'était
 * faux, et vérifié trop tard — sans le détail, l'alerte n'était pas « moins
 * précise », elle était IMPOSSIBLE. *On ne décide pas qu'un appel est un
 * confort sans avoir lu ce que le serveur exige* (« une cause plausible n'est
 * pas une cause », D107, transposé à une contrainte).
 *
 * Donc : on résout, PUIS on referme. Le temps d'un appel, la page se couvre
 * d'un voile avec son indicateur — ce que le membre lit comme « ça travaille »,
 * et non comme un écran figé. Un échec de réseau n'enregistre rien, le dit
 * dans une alerte du système, et laisse la page ouverte : *un geste qui échoue
 * doit pouvoir se refaire là où on l'a fait.*
 *
 * ── LA SAISIE LIBRE EST REFUSÉE ICI, ET C'EST LA MÊME RAISON ────────────────
 * `accepteLaSaisieLibre={false}` : une ville tapée à la main n'a ni `placeId`
 * ni code pays, donc aucun moyen d'en obtenir un. Proposer cette sortie
 * afficherait une porte qui mène à un refus.
 */
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { CityPicker, type VilleSaisie } from '@/components/city-picker';
import { Brand } from '@/constants/theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { ecrireDansLeBrouillon, lireLeBrouillon, type LieuChoisi } from '@/lib/alerte-brouillon';
import { fetchPlaceDetails } from '@/lib/api/places.api';
import { revenir } from '@/lib/revenir';

const RETOUR = '/(tabs)/favorites';

export default function VilleDeLAlerteScreen() {
  const { champ } = useLocalSearchParams<{ champ?: string }>();
  const cible: 'depart' | 'arrivee' = champ === 'arrivee' ? 'arrivee' : 'depart';

  const t = useTranslations('favorites');
  const tr = useTranslations('search');
  const locale = useLocale();
  const topInset = useTopInset();
  const [resolution, setResolution] = useState(false);

  const onPick = useCallback(
    (ville: VilleSaisie, contexte: { jetonDeSession: string }) => {
      /**
       * **D250 — UNE ADRESSE TAPÉE N'A RIEN À RÉSOUDRE, ET C'EST TOUT LE LOT.**
       *
       * Cet écran était sans issue quand Google se taisait : la saisie libre y
       * est refusée (`accepteLaSaisieLibre={false}`, D197) pour une raison
       * exacte — un texte nu n'a ni `placeId` ni code pays, et le serveur
       * exige le code. La saisie MANUELLE le rend, parce que le membre le
       * CHOISIT : `validateSavedRoutePayload` demande la ville, le nom du pays
       * et son code sur deux lettres, **et rien d'autre** — ni coordonnées, ni
       * `placeId`. Les trois sont là.
       *
       * Ce qu'on perd est nommé plutôt que découvert : sans coordonnées, le
       * palier 3 de l'appariement (même pays, moins de 50 km, score 70) est
       * hors d'atteinte. Le palier 2 — codes ISO + ville normalisée, score 100
       * — ne l'est pas. Une alerte tapée apparie donc **sa** ville, pas celle
       * d'à côté.
       */
      if (ville.adresse !== null) {
        const codePays = ville.adresse.countryCode ?? '';
        const nomDeVille = ville.adresse.city ?? ville.ville;
        if (codePays.length === 0 || nomDeVille.trim().length === 0) {
          // Impossible par construction (le formulaire exige les deux), mais
          // on ne dépose pas un brouillon que le serveur refusera : c'est la
          // leçon de D100 — *un contrôle qui affiche une valeur qu'il
          // n'applique pas*.
          Alert.alert(t('wishes.creer.echecTitre'), t('wishes.creer.echecCorps'));
          return;
        }
        ecrireDansLeBrouillon({
          [cible]: {
            ville: nomDeVille,
            pays: ville.pays.length > 0 ? ville.pays : null,
            codePays,
            placeId: null,
            lat: null,
            lng: null,
          } satisfies LieuChoisi,
        } as Partial<{ depart: LieuChoisi; arrivee: LieuChoisi }>);
        revenir(RETOUR);
        return;
      }

      setResolution(true);
      void fetchPlaceDetails(ville.placeId, locale, contexte.jetonDeSession).then((details) => {
        setResolution(false);
        /**
         * **Un code pays absent est un échec, pas une valeur.** `CityDetails`
         * déclare tout nullable sauf la ville ; enregistrer un lieu sans code
         * reviendrait à poser dans le formulaire une ville que le serveur
         * refusera — le défaut de D100 (*un contrôle qui affiche une valeur
         * qu'il n'applique pas*).
         */
        const codePays = details?.countryCode?.trim() ?? '';
        if (details === null || codePays.length === 0) {
          Alert.alert(t('wishes.creer.echecTitre'), t('wishes.creer.echecCorps'));
          return;
        }

        const choisie: LieuChoisi = {
          ville: ville.ville,
          // Le nom du pays vient du détail quand il l'a ; la ligne secondaire
          // de la suggestion est le repli, et elle dit la même chose.
          pays: details.country ?? (ville.pays.length > 0 ? ville.pays : null),
          codePays,
          placeId: ville.placeId.length > 0 ? ville.placeId : null,
          lat: details.lat,
          lng: details.lng,
        };
        ecrireDansLeBrouillon({ [cible]: choisie } as Partial<{
          depart: LieuChoisi;
          arrivee: LieuChoisi;
        }>);
        revenir(RETOUR);
      });
    },
    [cible, locale, t]
  );

  return (
    <>
      <CityPicker
        title={cible === 'arrivee' ? t('wishes.creer.arrivee') : t('wishes.creer.depart')}
        placeholder={
          cible === 'arrivee' ? t('wishes.creer.arriveeIndice') : t('wishes.creer.departIndice')
        }
        initial={lireLeBrouillon()[cible]?.ville ?? ''}
        topInset={topInset}
        textes={{
          back: tr('back'),
          clear: tr('city.clear'),
          noResult: tr('city.noResult'),
          unavailable: tr('city.unavailable'),
          unavailableStrict: tr('city.unavailableStrict'),
          retry: tr('city.retry'),
          useTyped: (city) => tr('city.useTyped', { city }),
        }}
        accepteLaSaisieLibre={false}
        onCloseAction={() => revenir(RETOUR)}
        onPickAction={onPick}
      />
      {resolution ? (
        /**
         * Le voile est `pointerEvents: 'auto'` par défaut : il intercepte les
         * touchers, donc on ne peut pas choisir une DEUXIÈME ville pendant que
         * la première se résout. C'est la garde la plus simple contre deux
         * réponses qui se croisent — et elle n'a pas besoin d'un jeton.
         */
        <View style={styles.voile} accessibilityRole="progressbar">
          <ActivityIndicator size="large" color={Brand.mango} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  voile: {
    // `absoluteFill` et non `absoluteFillObject` : le second n'existe plus dans
    // les types générés de React Native, `tsc` l'a dit avant le simulateur.
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    // Un voile neutre, qui assombrit sans teinter : il n'appartient à aucun
    // thème puisqu'il passe par-dessus les deux.
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
});
