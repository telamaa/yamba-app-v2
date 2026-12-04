/**
 * favorites.tsx — l'onglet « Favoris » (A210).
 * ============================================
 * Il regroupe les TROIS objets de la même famille — ce que j'ai mis de côté,
 * ce que j'attends, qui je suis — là où le cœur des cartes de résultat ne
 * menait nulle part (l'impasse consignée en A205).
 *
 *   • Trajets   → `GET /trips/favorites`  (D46) — MÊME DTO que la recherche,
 *                 donc la carte de résultat est réutilisée TELLE QUELLE.
 *   • Souhaits  → `GET /saved-routes`     — les alertes de route.
 *   • Voyageurs → `GET /me/following`     — les abonnements.
 *
 * AUCUN endpoint mobile (A204/A205) : les trois existaient déjà en production.
 *
 * Un favori SURVIT à la fin du trajet (D46) : les passés ne sont jamais
 * supprimés, ils sont REPLIÉS sous les actifs — la demande utilisateur
 * (« les annonces encore en ligne ») est servie sans contredire la décision.
 *
 * Derrière la porte d'identité (A58/A63) : l'onglet reste VISIBLE et montre
 * la porte, jamais un onglet caché.
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFocusEffect, useLocalSearchParams, router} from 'expo-router';
import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { IdentityGate } from '@/components/identity-gate';
import { EtatVide } from '@/components/etat-vide';
import { HeaderActions } from '@/components/header-actions';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TripResultCard } from '@/components/trip-result-card';
import { estFavori, oublierLEcart, useVersionDesFavoris } from '@/lib/favoris-state'; // D148 1A
import { BandeauDannulation } from '@/components/ui/bandeau-dannulation'; // P1
import { FENETRE_DANNULATION_MS } from '@/lib/retrait-annulable'; // P1
import { suivreLeVoyageur } from '@/lib/api/public-user.api'; // D174
import { Brand, MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { countryName } from '@/lib/country-name';
import { TAILLE_DU_PAYS, libelleDuCorridor } from '@/lib/ville-et-pays';
import { ApiError } from '@/lib/api/client';
import {
  deleteSavedRoute,
  listFavoriteTrips,
  listMyFollowing,
  listSavedRoutes,
  setSavedRouteEmail,
  type FollowedCarrier,
  type SavedRoute,
} from '@/lib/api/favorite.api';
import type { TripSearchResult } from '@/lib/api/search.api';
import { formatLongDate, getInitials } from '@/lib/trip-format';
import { formatRating, intlTagFor } from '@/lib/number-format';

const SEGMENTS = ['trips', 'wishes', 'carriers'] as const;
type Segment = (typeof SEGMENTS)[number];

type Data = {
  trips: TripSearchResult[];
  wishes: SavedRoute[];
  carriers: FollowedCarrier[];
};

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; correlationId: string | null }
  | { kind: 'loaded'; data: Data };

export default function FavoritesScreen() {
  return (
    <IdentityGate destination="favorites">
      <FavoritesContent />
    </IdentityGate>
  );
}

function FavoritesContent() {
  const t = useTranslations('favorites');
  /**
   * D134 2C — LE SEGMENT S'OUVRE PAR LIEN.
   *
   * Il vivait en mémoire locale : aucun appelant ne pouvait ouvrir l'onglet
   * sur « Souhaits ». Les deux rangées du groupe Alertes du profil auraient
   * donc mené toutes les deux au même endroit — une porte qui s'ouvre
   * toujours sur la même pièce est une porte de trop.
   *
   * Le paramètre n'est lu qu'au MONTAGE (état initial) : une fois dans
   * l'onglet, c'est le doigt qui commande, pas l'URL.
   */
  const { segment: demande } = useLocalSearchParams<{ segment?: string }>();
  const [segment, setSegment] = useState<Segment>(
    (SEGMENTS as readonly string[]).includes(demande ?? '') ? (demande as Segment) : 'trips'
  );
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  // D88 — le défilement escamote la barre d'onglets (worklet, fil d'interface).

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      // Les trois segments en PARALLÈLE : l'onglet s'ouvre en un seul
      // aller-retour perçu, et basculer de segment n'attend rien.
      const [favorites, wishes, carriers] = await Promise.all([
        listFavoriteTrips(),
        listSavedRoutes(),
        listMyFollowing(),
      ]);
      setState({
        kind: 'loaded',
        data: { trips: favorites.trips, wishes, carriers },
      });
    } catch (err) {
      setState({
        kind: 'error',
        message: err instanceof ApiError ? err.message : t('error.body'),
        correlationId: err instanceof ApiError ? err.correlationId : null,
      });
    }
  }, [t]);

  /**
   * **AU FOCUS, et non au seul montage** (défaut trouvé en recette sur iPhone le 03/12).
   *
   * Un onglet reste MONTÉ : `useEffect` sur le montage ne s'exécute donc qu'une fois, à la
   * première visite. On ajoutait un trajet aux favoris depuis sa fiche, on revenait ici —
   * et la liste d'il y a dix minutes était toujours là. Mesuré dans le journal du
   * gateway : le `POST .../favorite` répondait 200, la ligne existait en base, et
   * **aucun `GET /trips/favorites` ne suivait**.
   *
   * *Un écran qui ne se recharge qu'au montage affiche l'état du monde au moment où on
   * l'a ouvert la première fois.* Vingt-huit écrans de cette application utilisaient déjà
   * `useFocusEffect` ; celui-ci et l'accueil étaient les deux qui ne le faisaient pas —
   * et ce sont exactement les deux que la recette a signalés.
   */
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.titleRow}>
          {/* `title` et non `subtitle` : le même cran que la porte
              d'identité, pour que le nom de la page ne saute pas d'une taille
              à l'autre au moment où la session s'ouvre. */}
          <ThemedText type="title" style={styles.title}>
            {t('title')}
          </ThemedText>
          <HeaderActions />
        </View>

        <SegmentedControl current={segment} onSelectAction={setSegment} />

        {state.kind === 'loading' && <ActivityIndicator color={Brand.mango} style={styles.spinner} />}

        {state.kind === 'error' && (
          <View style={styles.stateBlock}>
            <ThemedText style={styles.centered}>{state.message}</ThemedText>
            {state.correlationId !== null && (
              <ThemedText type="code" themeColor="textSecondary" style={styles.centered}>
                {state.correlationId}
              </ThemedText>
            )}
            <Pressable onPress={load}>
              <ThemedText type="linkPrimary">{t('error.retry')}</ThemedText>
            </Pressable>
          </View>
        )}

        {/* `Reanimated.ScrollView` et non `ScrollView` : seul un conteneur
            animé sait appeler le worklet de défilement. */}
        {state.kind === 'loaded' && (
          <Reanimated.ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}>
            {segment === 'trips' && <TripsSegment trips={state.data.trips} />}
            {segment === 'wishes' && <WishesSegment wishes={state.data.wishes} onChangedAction={load} />}
            {segment === 'carriers' && (
              <CarriersSegment carriers={state.data.carriers} onChangedAction={load} />
            )}
          </Reanimated.ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

/* ── Le sélecteur de segment ─────────────────────────────────────────────── */

function SegmentedControl({
  current,
  onSelectAction,
}: {
  current: Segment;
  onSelectAction: (segment: Segment) => void;
}) {
  const t = useTranslations('favorites');
  const theme = useTheme();

  return (
    <View style={[styles.segments, { backgroundColor: theme.backgroundElement }]}>
      {SEGMENTS.map((key) => {
        const active = key === current;
        return (
          <Pressable
            key={key}
            onPress={() => onSelectAction(key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.segment,
              active && { backgroundColor: theme.background },
            ]}>
            <ThemedText
              type="smallBold"
              themeColor={active ? 'text' : 'textSecondary'}>
              {t(`segments.${key}`)}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * D148 1A — **UN FAVORI RETIRÉ RESTE VISIBLE, ATTÉNUÉ, TANT QU'ON NE QUITTE PAS
 * L'ÉCRAN.** Le geste est donc son propre retour en arrière.
 *
 * *Pourquoi pas un toast.* Le mobile n'en a aucun, et `@expo/ui` n'offre un
 * `Snackbar` que côté Jetpack Compose — **Android seulement**. UIKit n'a pas
 * d'équivalent : Apple ne recommande aucune bannière d'action transitoire. En
 * poser un sur iOS serait imiter un idiome Material, c'est-à-dire exactement ce
 * que D143 a passé une journée à retirer.
 *
 * La ligne atténuée porteuse d'un « Annuler » est native **partout**, et elle
 * respecte la règle du cahier : *le comportement est identique sur les trois
 * plateformes, seule l'affordance reste native.* Un `Snackbar` Material côté
 * Android en serait un raffinement de RENDU, pas un changement de mécanisme.
 *
 * **Déclaré au niveau du MODULE**, jamais dans le corps d'un écran : un
 * composant défini dans un render change d'identité à chaque rendu et fait
 * remonter son sous-arbre (D148 1B — c'est le défaut du focus perdu).
 */
/* ── Segment « Trajets » ─────────────────────────────────────────────────── */

function TripsSegment({ trips }: { trips: TripSearchResult[] }) {
  const t = useTranslations('favorites');
  const [showPast, setShowPast] = useState(false);

  /**
   * **D148 1A GARDE SA RAISON, ET PERD SA FORME (P1).** On s'abonne à la VERSION
   * de la mémoire plutôt qu'à chaque trajet : un hook par trajet ferait varier
   * le nombre de hooks avec la longueur de la liste, ce que React interdit. La
   * version change à chaque écriture, le filtre ci-dessous est pur, et
   * `estFavori` tranche trajet par trajet.
   *
   * *Rien n'est rechargé* : le serveur reste la source, l'écart local ne fait
   * que masquer. C'est ce qui rend l'annulation GRATUITE — oublier l'écart fait
   * réapparaître la ligne, sans aller-retour. **Ce qui change, c'est que la
   * carte S'EN VA au lieu de s'atténuer sur place** : une carte encore présente
   * dit « rien ne s'est passé », quelle que soit son opacité.
   */
  useVersionDesFavoris();

  /**
   * **LE RETRAIT EST DÉRIVÉ, PAS NOTIFIÉ.** Le cœur vit dans la carte, loin
   * d'ici ; plutôt que de faire remonter un événement à travers deux niveaux,
   * cet effet compare la liste à l'écart local et en déduit ce qui vient de
   * partir. Deux avantages : **aucun changement à `favoris-state.ts`** (le
   * module est touché par un autre lot en cours, et deux lots sur un même
   * fichier se heurtent), et un retrait déclenché depuis N'IMPORTE OÙ — la
   * fiche du trajet, une page de résultats — est vu ici de la même façon.
   */
  const [annonce, setAnnonce] = useState<string | null>(null);
  const partis = trips.filter((trip) => !estFavori(trip.id, trip.isFavorite)).map((tr) => tr.id);
  const signature = partis.join(',');

  useEffect(() => {
    // Un retrait ANNULÉ vide la liste : le bandeau se referme de lui-même,
    // sans qu'aucun code ne le lui dise.
    setAnnonce(partis.length === 0 ? null : partis[partis.length - 1]);
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * La fenêtre d'annulation se referme d'elle-même. **Le `setTimeout` est
   * ré-armé à chaque nouveau retrait** (la clé de l'effet est la signature), ce
   * qui est le comportement voulu : retirer un deuxième favori rouvre la
   * fenêtre entière plutôt que d'hériter du reste de la précédente.
   */
  useEffect(() => {
    if (annonce === null) return;
    const minuteur = setTimeout(() => setAnnonce(null), FENETRE_DANNULATION_MS);
    return () => clearTimeout(minuteur);
  }, [annonce]);

  // D46 : un favori survit à la fin du trajet. On montre les ENCORE EN LIGNE,
  // et les passés restent accessibles d'un toucher — jamais supprimés.
  const now = Date.now();
  const isPast = (trip: TripSearchResult) =>
    typeof trip.departureAt === 'string' && new Date(trip.departureAt).getTime() <= now;
  // **Le retrait filtre AVANT la date.** L'ordre compte : un trajet retiré ne
  // doit réapparaître ni dans la liste active, ni sous « trajets passés ».
  const restants = trips.filter((trip) => estFavori(trip.id, trip.isFavorite));
  const active = restants.filter((trip) => !isPast(trip));
  const past = restants.filter(isPast);

  /**
   * **L'ÉTAT VIDE SE JUGE SUR CE QUI RESTE, et c'est le dernier retrait qui le
   * révèle.** `trips.length === 0` aurait gardé la liste « non vide » après le
   * retrait du dernier favori : écran blanc, sans phrase. *Un écran vide sans
   * phrase se lit comme un chargement qui n'a jamais fini.*
   *
   * Mais le bandeau doit SURVIVRE à l'état vide — sinon retirer son dernier
   * favori ôterait du même geste le moyen de l'annuler.
   */
  if (restants.length === 0) {
    return (
      <>
        <EtatVide icon="heart-outline" titre={t('trips.emptyTitle')} corps={t('trips.emptyBody')} />
        <BandeauDannulation
          visible={annonce !== null}
          message={t('trips.removed')}
          libelleDeLAction={t('trips.undo')}
          onAnnulerAction={() => {
            if (annonce !== null) oublierLEcart(annonce);
          }}
        />
      </>
    );
  }

  return (
    <View style={styles.list}>
      {/* **`TripResultCard` NUE : le composant `Retirable` a disparu.** Il
          n'existait que pour rendre la carte atténuée avec sa barre d'annulation
          sous elle ; une carte retirée n'est plus rendue du tout, donc son
          enveloppe n'a plus d'objet. *Supprimer le composant plutôt que de le
          vider est ce qui empêche quelqu'un de le réutiliser dans six mois.* */}
      {active.map((trip) => (
        <TripResultCard key={trip.id} trip={trip} />
      ))}

      {past.length > 0 && (
        <>
          <Pressable
            onPress={() => setShowPast((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showPast }}
            style={styles.pastToggle}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('past', { count: past.length })}
            </ThemedText>
            <Ionicons name={showPast ? 'chevron-up' : 'chevron-down'} size={14} color="#94A3B8" />
          </Pressable>
          {showPast && past.map((trip) => <TripResultCard key={trip.id} trip={trip} />)}
        </>
      )}

      <BandeauDannulation
        visible={annonce !== null}
        message={t('trips.removed')}
        libelleDeLAction={t('trips.undo')}
        onAnnulerAction={() => {
          if (annonce !== null) oublierLEcart(annonce);
        }}
      />
    </View>
  );
}

/**
 * Le pays dans la langue du LECTEUR. Le code ISO est la source de vérité ; le
 * texte stocké (figé dans la langue du créateur) ne sert qu'en dernier recours.
 */
function paysDe(code: string | null | undefined, locale: string, texte?: string | null): string {
  // `countryName` ne prend que le code : le texte stocké est le dernier
  // recours, et il est déjà figé dans la langue de celui qui a créé l'objet.
  return countryName(code, locale) ?? (texte ?? '').trim();
}

/* ── Segment « Souhaits » ────────────────────────────────────────────────── */

function WishesSegment({
  wishes,
  onChangedAction,
}: {
  wishes: SavedRoute[];
  onChangedAction: () => void;
}) {
  const t = useTranslations('favorites');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const [geste, setGeste] = useState(false);

  const basculerEmail = useCallback(
    async (alerte: SavedRoute) => {
      if (geste) return;
      setGeste(true);
      try {
        await setSavedRouteEmail(alerte.id, !alerte.emailEnabled);
        onChangedAction();
      } finally {
        setGeste(false);
      }
    },
    [geste, onChangedAction]
  );

  const supprimer = useCallback(
    async (id: string) => {
      if (geste) return;
      setGeste(true);
      try {
        await deleteSavedRoute(id);
        onChangedAction();
      } finally {
        setGeste(false);
      }
    },
    [geste, onChangedAction]
  );

  const demanderLaSuppression = useCallback(
    (alerte: SavedRoute) => {
      Alert.alert(
        t('wishes.deleteTitle'),
        t('wishes.deleteBody', {
          route: libelleDuCorridor(
            { ville: alerte.originCity, pays: paysDe(alerte.originCountryCode, locale) },
            { ville: alerte.destinationCity, pays: paysDe(alerte.destinationCountryCode, locale) }
          ),
        }),
        [
          { text: t('wishes.deleteCancel'), style: 'cancel' },
          { text: t('wishes.delete'), style: 'destructive', onPress: () => void supprimer(alerte.id) },
        ]
      );
    },
    [locale, supprimer, t]
  );

  if (wishes.length === 0) {
    return (
      <EtatVide
        icon="notifications-outline"
        titre={t('wishes.emptyTitle')}
        corps={t('wishes.emptyBody')}
      />
    );
  }

  return (
    <View style={styles.list}>
      {wishes.map((wish) => (
        <ThemedView key={wish.id} type="backgroundElement" style={styles.card}>
          {/* D125 1D — la pastille « En pause » est partie : `isActive` est créé
              à `true`, filtré sur `true`, et écrit à `false` NULLE PART (ni
              route membre, ni cron, ni admin). Elle nommait un état que rien
              dans le produit ne peut produire — le défaut de D100. */}
          {/* D131 — « Ville, Pays », comme sur le site : le pays plus petit et
              plus clair que la ville, et traduit pour le LECTEUR (le code ISO
              est la source de vérité). */}
          <ThemedText type="smallBold" style={styles.route}>
            {wish.originCity}
            <ThemedText type="small" themeColor="textSecondary" style={styles.pays}>
              {paysDe(wish.originCountryCode, locale) ? `, ${paysDe(wish.originCountryCode, locale)}` : ''}
            </ThemedText>
            <ThemedText style={styles.arrow}> → </ThemedText>
            {wish.destinationCity}
            <ThemedText type="small" themeColor="textSecondary" style={styles.pays}>
              {paysDe(wish.destinationCountryCode, locale) ? `, ${paysDe(wish.destinationCountryCode, locale)}` : ''}
            </ThemedText>
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {wish.earliestDate
              ? formatLongDate(wish.earliestDate, locale)
              : t('wishes.anyDate')}
            {wish.includeNearby ? ` · ${t('wishes.nearby')}` : ''}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('wishes.expires', { date: formatLongDate(wish.expiresAt, locale) })}
          </ThemedText>

          {/* D125 1C — les deux gestes que le serveur sait faire, et rien de
              plus : la bascule porte sur l'E-MAIL (le seul interrupteur que
              `PATCH /saved-routes/:id` accepte), et la suppression demande une
              confirmation — on ne détruit pas sur un effleurement. */}
          <View style={styles.wishActions}>
            <Pressable
              onPress={() => void basculerEmail(wish)}
              disabled={geste}
              accessibilityRole="switch"
              accessibilityState={{ checked: wish.emailEnabled, disabled: geste }}
              accessibilityLabel={t('wishes.emailToggle')}
              style={[styles.wishAction, { borderColor: theme.backgroundSelected }]}>
              <Ionicons
                name={wish.emailEnabled ? 'mail' : 'mail-outline'}
                size={15}
                color={wish.emailEnabled ? Brand.mango : theme.textSecondary}
              />
              <ThemedText type="small">
                {wish.emailEnabled ? t('wishes.emailOn') : t('wishes.emailOff')}
              </ThemedText>
            </Pressable>

            {/* D131 — LA CONFIRMATION EST UNE ALERTE NATIVE, pas un dépliement.
                Le dépliement poussait les cartes du dessous PENDANT que le
                pouce visait — un décalage de mise en page sous le doigt est la
                cause classique du geste raté. Et l'app confirme déjà ainsi
                l'annulation et la suppression d'un trajet (`trips/mine.tsx`) :
                une seule façon de demander « es-tu sûr ? ». Le bouton de
                destruction porte le style `destructive` du système : rouge,
                annoncé comme tel par VoiceOver, annulation par défaut. */}
            <Pressable
              onPress={() => demanderLaSuppression(wish)}
              disabled={geste}
              accessibilityRole="button"
              accessibilityLabel={t('wishes.delete')}
              style={[styles.wishAction, { borderColor: theme.backgroundSelected }]}>
              <Ionicons name="trash-outline" size={15} color={theme.textSecondary} />
              <ThemedText type="small">{t('wishes.delete')}</ThemedText>
            </Pressable>
          </View>
        </ThemedView>
      ))}
    </View>
  );
}

/* ── Segment « Voyageurs » ───────────────────────────────────────────────── */

function CarriersSegment({
  carriers,
  onChangedAction,
}: {
  carriers: FollowedCarrier[];
  onChangedAction: () => void;
}) {
  const t = useTranslations('favorites');
  const locale = useLocale();
  const theme = useTheme();

  /**
   * D174 — **LE RETRAIT EST LOCAL D'ABORD, COMME POUR LES FAVORIS.** La carte
   * quitte la liste au geste, et l'annulation est gratuite tant que la fenêtre
   * est ouverte : on n'appelle le serveur qu'à la fermeture de cette fenêtre.
   *
   * *Pourquoi pas l'inverse (appeler puis annuler en rappelant) :* un
   * « ne plus suivre » suivi d'une annulation ferait deux écritures serveur pour
   * un geste que le membre regrette aussitôt — et la seconde pourrait échouer,
   * laissant le membre délié de quelqu'un qu'il voulait garder.
   */
  const [retires, setRetires] = useState<string[]>([]);
  const [annonce, setAnnonce] = useState<string | null>(null);

  const dernier = retires.length === 0 ? null : retires[retires.length - 1];

  /** Confirme auprès du serveur ce que l'écran montre depuis huit secondes. */
  const confirmerLeRetrait = useCallback(
    async (slug: string) => {
      try {
        await suivreLeVoyageur(slug, false);
        onChangedAction();
      } catch {
        // **Le serveur a refusé : la carte REVIENT.** Une liste qui garde une
        // ligne absente du serveur mentirait au prochain chargement.
        setRetires((liste) => liste.filter((s) => s !== slug));
      }
    },
    [onChangedAction]
  );

  useEffect(() => {
    if (annonce === null) return;
    const slug = annonce;
    const minuteur = setTimeout(() => {
      setAnnonce(null);
      void confirmerLeRetrait(slug);
    }, FENETRE_DANNULATION_MS);
    return () => clearTimeout(minuteur);
  }, [annonce, confirmerLeRetrait]);

  /**
   * **LE MENU NATIF, et il n'est pas une confirmation.** `Alert` avec une option
   * `destructive` est le motif du dépôt pour un geste de destruction
   * (`securite.tsx`, `trips/mine.tsx`) — ici il sert à DÉCOUVRIR l'action, que
   * rien d'autre ne rendrait visible sur une carte dont le toucher navigue.
   *
   * *Il n'y a donc pas de « es-tu sûr ? » :* le retrait s'annule pendant huit
   * secondes, et demander deux fois une chose réversible est une friction sans
   * objet.
   */
  const ouvrirLeMenu = useCallback(
    (slug: string, prenom: string) => {
      Alert.alert(prenom, undefined, [
        { text: t('carriers.cancel'), style: 'cancel' },
        {
          text: t('carriers.unfollow'),
          style: 'destructive',
          onPress: () => {
            setRetires((liste) => (liste.includes(slug) ? liste : [...liste, slug]));
            setAnnonce(slug);
          },
        },
      ]);
    },
    [t]
  );

  const restants = carriers.filter(({ user }) => !retires.includes(user.publicSlug));

  if (restants.length === 0) {
    return (
      <>
        <EtatVide
          icon="people-outline"
          titre={t('carriers.emptyTitle')}
          corps={t('carriers.emptyBody')}
        />
        {/* Le bandeau SURVIT à l'état vide : se délier du dernier Voyageur
            suivi ne doit pas ôter du même geste le moyen de l'annuler. */}
        <BandeauDannulation
          visible={annonce !== null}
          message={t('carriers.unfollowed')}
          libelleDeLAction={t('trips.undo')}
          onAnnulerAction={() => {
            if (dernier !== null) setRetires((l) => l.filter((s) => s !== dernier));
            setAnnonce(null);
          }}
        />
      </>
    );
  }

  return (
    <View style={styles.list}>
      {restants.map(({ user }) => (
        <View key={user.id}>
          {/**
            * D174 — **LA CARTE EST ENFIN TOUCHABLE.** Son commentaire d'origine
            * disait : « la fiche profil public n'existe pas encore dans l'app :
            * la carte INFORME sans naviguer […] elle deviendra touchable avec
            * son lot ». L'écran existe depuis D141 (`app/user/[slug].tsx`), et
            * ce lot est celui qu'elle annonçait. *Un commentaire qui promet une
            * suite doit être relu quand la suite arrive.*
            *
            * Toucher NAVIGUE, appui long OUVRE LE MENU : deux gestes, deux
            * intentions, et le plus courant est le plus simple.
            */}
          <Pressable
            onPress={() => router.push(`/user/${user.publicSlug}`)}
            onLongPress={() => ouvrirLeMenu(user.publicSlug, user.firstName)}
            accessibilityRole="button"
            accessibilityLabel={`${user.firstName} ${user.lastInitial ? `${user.lastInitial}.` : ''}`}
            accessibilityHint={t('carriers.hint')}>
          <ThemedView type="backgroundElement" style={[styles.card, styles.carrierCard]}>
            {user.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
            ) : (
              <View
                style={[
                  styles.avatar,
                  styles.avatarFallback,
                  { backgroundColor: theme.backgroundSelected },
                ]}>
                <ThemedText type="smallBold">
                  {getInitials(user.firstName, user.lastInitial)}
                </ThemedText>
              </View>
            )}
            <View style={styles.carrierIdentity}>
              <ThemedText type="smallBold">
                {user.firstName} {user.lastInitial ? `${user.lastInitial}.` : ''}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {user.carrierRatingCount > 0
                  ? `★ ${formatRating(user.carrierRatingAvg ?? 0, intlTagFor(locale))} · ${t('carriers.trips', { count: user.totalTripsPublished })}`
                  : t('carriers.newCarrier')}
              </ThemedText>
              {/* D131 — le corridor est composé DANS un gabarit i18n, qui ne
                  porte qu'un seul rang typographique : le pays y entre donc au
                  même rang que la ville, en toutes lettres. Mieux vaut un pays
                  nommé qu'un pays absent. */}
              <ThemedText type="small" themeColor={user.nextUpcomingTrip ? 'tint' : 'textSecondary'}>
                {user.nextUpcomingTrip
                  ? t('carriers.nextTrip', {
                      route: libelleDuCorridor(
                        {
                          ville: user.nextUpcomingTrip.originCity,
                          pays: paysDe(user.nextUpcomingTrip.originCountryCode, locale, user.nextUpcomingTrip.originCountry),
                        },
                        {
                          ville: user.nextUpcomingTrip.destinationCity,
                          pays: paysDe(user.nextUpcomingTrip.destinationCountryCode, locale, user.nextUpcomingTrip.destinationCountry),
                        }
                      ),
                    })
                  : t('carriers.noNextTrip')}
              </ThemedText>
            </View>
          </ThemedView>
          </Pressable>
        </View>
      ))}

      <BandeauDannulation
        visible={annonce !== null}
        message={t('carriers.unfollowed')}
        libelleDeLAction={t('trips.undo')}
        onAnnulerAction={() => {
          if (dernier !== null) setRetires((l) => l.filter((s) => s !== dernier));
          setAnnonce(null);
        }}
      />
    </View>
  );
}

/* ── L'état vide, commun aux trois segments ──────────────────────────────── */

const styles = StyleSheet.create({
  wishActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  /**
   * D131 — le pays, deux points sous la ville. La mesure vient de
   * `lib/ville-et-pays.ts` : un littéral ici serait une deuxième copie, et
   * deux copies divergent (D110).
   */
  pays: {
    // Pas de `fontWeight` : la graisse vient de la FAMILLE (règle du dépôt —
    // sur Android le système épaissit un dessin déjà épais). Le pays est rendu
    // par un `ThemedText type="small"`, dont la famille est déjà la régulière ;
    // il ne reste ici que la TAILLE, qui vient de `lib/ville-et-pays.ts`.
    fontSize: TAILLE_DU_PAYS,
  },
  wishAction: {
    // 44 pt de haut : la cible tactile minimale de l'application.
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
  },
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  title: {
    flexShrink: 1,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  segments: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.one,
    borderRadius: 999,
  },
  scroll: {
    // La barre d'onglets FLOTTE sur le contenu (leçon du 28/09).
    paddingTop: Spacing.three,
    paddingBottom: ReserveBasse + Spacing.six,
    flexGrow: 1,
  },
  list: {
    gap: Spacing.two,
  },
  card: {
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.one,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  route: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  arrow: {
    color: Brand.mango,
  },
  carrierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  carrierIdentity: {
    flex: 1,
    gap: Spacing.half,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
  stateBlock: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.four,
  },
  spinner: {
    paddingTop: Spacing.four,
  },
});
