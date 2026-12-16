/**
 * trip/[id].tsx — la fiche publique d'un trajet.
 * ===============================================
 * Refonte du 13/10 au soir, sur les captures de l'implémentation : la
 * première version transposait les CARTES du site (cinq boîtes grises
 * empilées sur fond noir). Tout y avait le même poids, donc rien n'en
 * avait : « pas très sexy et un peu trop chargé », et c'était juste.
 *
 * La règle de cette version : **une page à PLAT, des sections séparées par
 * un filet, et UNE SEULE carte — le prix.** C'est la grammaire des fiches
 * natives (Airbnb, Booking) : la carte redevient un signal parce qu'elle
 * est unique. Trois autres leviers de densité :
 *   • ce qui se lit AVANT de décider reste visible (route, horaires,
 *     Voyageur, prix, lieux) ; ce qui se lit APRÈS se replie derrière un
 *     dépliant (détails du prix, familles refusées, conditions) ;
 *   • les lieux sont des LIGNES, pas des cartes bordées ;
 *   • les 8 familles ne s'affichent plus toutes : on montre ce que le
 *     Voyageur accepte, et on replie ce qu'il refuse.
 *
 * Le serveur décide de tout (RG-MOB-1) : visibilité (404 indiscernable),
 * comptage de la vue (A205), prix en CENTS. Et on ne promet rien qui
 * n'existe pas (A203) : pas de chevron vers un profil public absent de
 * l'app (A210), et la barre du bas DIT que la réservation arrive — elle
 * deviendra le vrai « Réserver » au lot suivant, sans bouger d'un pixel.
 */
import { Ionicons } from '@expo/vector-icons';
import { bagLabelKey } from '@/lib/bag-products';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { countryName } from '@/lib/country-name'; // D139
import { SEPARATEUR_VILLE_PAYS, TAILLE_DU_PAYS } from '@/lib/ville-et-pays'; // D131, D139 1B

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { ReportSheet } from '@/components/report-sheet';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { BackButton } from '@/components/back-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import { MANGO } from '@/lib/charte-de-couleurs';
import { addTripFavorite, removeTripFavorite } from '@/lib/api/favorite.api';
import { oublierLEcart, poserLEcart, useFavori } from '@/lib/favoris-state'; // D148 1A
import { estMonPropreTrajet } from '@/lib/mon-propre-trajet'; // D148 1C
import { BoutonDeDiscussion } from '@/components/bouton-de-discussion'; // R56.4
import { discussionProposable, relationDeBlocage } from '@/lib/blocage-de-membre'; // R56.4 / BLO-07
import {
  getMonTrajet,
  getPublicTrip,
  type PublicTrip,
  type TrajetDuProprietaire,
  type TripFamilyCondition,
  type TripLocationPoint,
} from '@/lib/api/trip.api';
import { remplacerLeBrouillon } from '@/lib/publish-draft';
import {
  repartirParLignes,
  vautLaPeineDeReplier,
  type MesureDePastille,
} from '@/lib/pastilles-en-lignes';
import { jePeuxModifier, repriseDuTrajet } from '@/lib/publish-reverse';
import { DEFAULT_LOCATION_ICON, LOCATION_ICONS } from '@/lib/location-format';
import {
  estimateShipperTotalCents,
  BILLING_FLOOR_KG,
  PRICING_EXAMPLE_PARAMS,
} from '@/lib/pricing-example';
import {
  clearPendingBooking,
  setPendingBooking,
  takePendingBooking,
} from '@/lib/auth-flow-state';
import { useSession } from '@/lib/session-context';
import {
  calculateCO2SavedKg,
  formatLocalTime,
  formatLongDate,
  formatMemberSince,
  formatPrice,
  formatPriceShort,
  formatTripDuration,
  getInitials,
  isPopular,
  showsViews,
} from '@/lib/trip-format';
import { roundToTenth, formatRating, intlTagFor } from '@/lib/number-format';
import {
  CLE_TITRE_DES_INTERDITS,
  NAMESPACE_DES_INTERDITS,
  ligneDesInterdits,
} from '@/lib/ce-qui-ne-voyage-pas';

/** Les 8 familles D14, dans l'ordre du site, avec le pictogramme qui les
 *  désigne — une liste d'icônes se balaie, une liste de mots se lit. */
const FAMILIES: { key: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'DOCUMENTS_PAPERS', icon: 'document-text-outline' },
  { key: 'CLOTHES_TEXTILE', icon: 'shirt-outline' },
  { key: 'FOOD_DRY_SEALED', icon: 'cube-outline' },
  { key: 'ELECTRONICS_DEVICES', icon: 'phone-portrait-outline' },
  { key: 'COSMETICS_CARE', icon: 'sparkles-outline' },
  { key: 'PARTS_TOOLS', icon: 'construct-outline' },
  { key: 'TOYS_CHILDCARE', icon: 'happy-outline' },
  { key: 'MISC_ACCESSORIES', icon: 'bag-handle-outline' },
];

const TRANSPORT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  PLANE: 'airplane',
  TRAIN: 'train',
  CAR: 'car-sport',
};

/* La frise partage UNE grille entre ses trois colonnes : sans hauteurs
   communes, la ville tombait sous son point (défaut vu sur la capture
   23h02). Ville + pays = 44 ; l'écart entre les deux arrêts = 28. */
const STOP_ROW_HEIGHT = 44;
const STOP_GAP_HEIGHT = 28;

type LoadState =
  | { kind: 'loading' }
  | { kind: 'notFound' }
  | { kind: 'error'; message: string; correlationId: string | null }
  | { kind: 'loaded'; trip: PublicTrip };

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('tripDetail');
  const theme = useTheme();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const trip = await getPublicTrip(String(id));
      setState({ kind: 'loaded', trip });
    } catch (err) {
      // 404 = introuvable OU plus visible (masqué, dépublié… indiscernables
      // à dessein, ANO-API-02) : même écran calme pour tous ces cas.
      if (err instanceof ApiError && err.status === 404) {
        setState({ kind: 'notFound' });
        return;
      }
      setState({
        kind: 'error',
        message: err instanceof ApiError ? err.message : t('error.network'),
        correlationId: err instanceof ApiError ? err.correlationId : null,
      });
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {state.kind === 'loading' && (
          <ActivityIndicator color={Brand.mango} style={styles.spinner} />
        )}

        {state.kind === 'notFound' && (
          <>
            <TopBar />
            <View style={styles.stateBlock}>
              <ThemedText type="smallBold" style={styles.centered}>
                {t('notFound.title')}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.centered}>
                {t('notFound.body')}
              </ThemedText>
            </View>
          </>
        )}

        {state.kind === 'error' && (
          <>
            <TopBar />
            <View style={styles.stateBlock}>
              <ThemedText style={styles.centered}>{state.message}</ThemedText>
              {state.correlationId !== null && (
                <ThemedText type="code" themeColor="textSecondary" style={styles.centered}>
                  {state.correlationId}
                </ThemedText>
              )}
              <Pressable onPress={load} accessibilityRole="button">
                <ThemedText type="linkPrimary">{t('error.retry')}</ThemedText>
              </Pressable>
            </View>
          </>
        )}

        {state.kind === 'loaded' && <TripDetailContent trip={state.trip} />}
      </SafeAreaView>
      {state.kind === 'loaded' && (
        <BottomBar
          trip={state.trip}
          background={theme.background}
          border={theme.backgroundElement}
        />
      )}
    </ThemedView>
  );
}

/* ── Chrome ──────────────────────────────────────────────────────────────── */

function TopBar({ trip }: { trip?: PublicTrip }) {
  const t = useTranslations('tripDetail');
  const theme = useTheme();
  const { user } = useSession();
  // D148 1C — mettre son PROPRE trajet en favori n'a pas de sens, et le serveur
  // le refuse déjà (`OWN_TRIP`). Le site masque le cœur depuis des mois
  // (`TripDetailView.tsx`) ; le téléphone le laissait, et découvrait le refus
  // par une alerte. *Un contrôle qui ne peut pas aboutir ne s'affiche pas.*
  const monTrajet = estMonPropreTrajet({ lecteur: user?.id, proprietaire: trip?.tripper?.id });

  return (
    <View style={styles.topBar}>
      <BackButton variant="boxed" label={t('back')} />
      {trip && !monTrajet ? <FavoriteButton trip={trip} /> : null}
    </View>
  );
}

/** Le cœur (D46), optimiste : un toucher inverse localement, l'API tranche,
 *  l'erreur remet comme avant. Un visiteur part vers la connexion. */
function FavoriteButton({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  const theme = useTheme();
  const { status } = useSession();
  /**
   * **D148 1A — LA SECONDE COPIE DU MÊME DÉFAUT.** Cet écran portait son propre
   * `override` local, exactement comme `trip-result-card.tsx` : le dépôt tenait
   * DEUX implémentations du même cœur, et aucune ne parlait à l'autre. *Après
   * avoir corrigé une fonction, on COMPTE ses copies* (D88, A224 lot 4) — il y
   * en avait deux, elles sont maintenant une.
   */
  const favorite = useFavori(trip.id, trip.isFavorite);
  const [pending, setPending] = useState(false);

  const toggle = async () => {
    if (pending) return;
    if (status !== 'authenticated') {
      router.push('/login');
      return;
    }
    const next = !favorite;
    poserLEcart(trip.id, next);
    setPending(true);
    try {
      await (next ? addTripFavorite(trip.id) : removeTripFavorite(trip.id));
    } catch (err) {
      oublierLEcart(trip.id);
      const code = err instanceof ApiError ? err.code : null;
      Alert.alert(
        code === 'OWN_TRIP'
          ? t('favorite.ownTrip')
          : code === 'TRIP_NOT_FAVORITABLE'
            ? t('favorite.notFavoritable')
            : t('favorite.error')
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Pressable
      onPress={toggle}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={favorite ? t('favorite.remove') : t('favorite.add')}
      accessibilityState={{ selected: favorite }}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <Ionicons
        name={favorite ? 'heart' : 'heart-outline'}
        size={20}
        color={favorite ? Brand.mango : theme.text}
      />
    </Pressable>
  );
}

function TripDetailContent({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <>
      <TopBar trip={trip} />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          // La barre collante ne doit jamais couvrir la dernière ligne.
          { paddingBottom: BOTTOM_BAR_HEIGHT + Math.max(insets.bottom, Spacing.three) },
        ]}
        showsVerticalScrollIndicator={false}>
        <Hero trip={trip} />
        <Itinerary trip={trip} />
        <Tripper trip={trip} />
        <Offer trip={trip} />
        <LegacyCategories trip={trip} />
        <Places trip={trip} />
        <Conditions />
        {trip.notes ? (
          <Section>
            <Disclosure title={t('notes.title')}>
              <ThemedText type="small" themeColor="textSecondary">
                {trip.notes}
              </ThemedText>
            </Disclosure>
          </Section>
        ) : null}

        <Pressable
          onPress={() => setReportOpen(true)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.reportLink, pressed && styles.pressed]}>
          <Ionicons name="flag-outline" size={13} color={theme.textSecondary} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.reportLabel}>
            {t('report.title.TRIP')}
          </ThemedText>
        </Pressable>
      </ScrollView>

      <ReportSheet
        visible={reportOpen}
        targetType="TRIP"
        targetRef={trip.id}
        onCloseAction={() => setReportOpen(false)}
      />
    </>
  );
}

/* ── Grammaire de la page : sections, filets, dépliants ──────────────────── */

/** Une section = un filet en haut et de l'air. Aucune boîte : le fond de la
 *  page suffit à séparer, et la seule carte de l'écran reste le prix. */
function Section({ title, children }: { title?: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.section, { borderTopColor: theme.backgroundElement }]}>
      {title ? (
        <ThemedText type="smallBold" style={styles.sectionTitle}>
          {title}
        </ThemedText>
      ) : null}
      {children}
    </View>
  );
}

/** Un dépliant pour ce qui se lit APRÈS avoir décidé (détails du prix,
 *  familles refusées, conditions) : présent, jamais encombrant. */
function Disclosure({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.disclosureHead, pressed && styles.pressed]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.disclosureTitle}>
          {title}
          {count !== undefined ? ` (${count})` : ''}
        </ThemedText>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={theme.textSecondary}
        />
      </Pressable>
      {open ? <View style={styles.disclosureBody}>{children}</View> : null}
    </View>
  );
}

function Chip({ label, tone }: { label: string; tone: 'teal' | 'mango' | 'muted' }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.chip,
        tone === 'teal' && styles.chipTeal,
        tone === 'mango' && styles.chipMango,
        tone === 'muted' && { backgroundColor: theme.backgroundElement },
      ]}>
      <ThemedText type="small" themeColor={tone === 'muted' ? 'textSecondary' : 'text'}>
        {label}
      </ThemedText>
    </View>
  );
}

/* ── Blocs ───────────────────────────────────────────────────────────────── */

function Hero({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  const theme = useTheme();

  // Même seuil que la carte de résultat : un compteur ne s'allume que
  // lorsqu'il rassure (cf. `showsViews`).
  const views = showsViews(trip.viewsCount) ? trip.viewsCount : null;

  return (
    <View style={styles.hero}>
      <ThemedText type="title" style={styles.route}>
        {trip.origin.city} <ThemedText style={styles.routeArrow}>→</ThemedText>{' '}
        {trip.destination.city}
      </ThemedText>
      {/* UNE ligne de méta, en icônes vectorielles : l'emoji œil de la
          première version jurait au milieu d'une interface dessinée. */}
      <View style={styles.metaRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('trippedBy', {
            firstName: trip.tripper.firstName,
            lastInitial: trip.tripper.lastInitial,
          })}
        </ThemedText>
        {views !== null && (
          <View style={styles.metaItem}>
            <Ionicons name="eye-outline" size={13} color={theme.textSecondary} />
            <ThemedText type="small" themeColor="textSecondary">
              {t('views', { count: views })}
            </ThemedText>
          </View>
        )}
        {isPopular(trip.viewsCount) && (
          <View style={styles.metaItem}>
            <Ionicons name="flame-outline" size={13} color={Brand.mango} />
            <ThemedText type="small" style={{ color: Brand.mango }}>
              {t('badges.popular')}
            </ThemedText>
          </View>
        )}
        {trip.ticketVerified && (
          <View style={styles.metaItem}>
            <Ionicons name="shield-checkmark-outline" size={13} color={theme.tint} />
            <ThemedText type="small" themeColor="tint">
              {t('badges.verifiedTicket')}
            </ThemedText>
          </View>
        )}
      </View>
    </View>
  );
}

function Itinerary({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';

  const departureTime = formatLocalTime(trip.dates.departureAt, trip.dates.departureTimeLocal);
  const arrivalTime = formatLocalTime(trip.dates.arrivalAt, trip.dates.arrivalTimeLocal);
  const duration = formatTripDuration(trip.dates);

  let variantLabel: string | null = null;
  let citiesLine: string | null = null;
  if (trip.transportMode === 'PLANE' && trip.flightType) {
    variantLabel =
      trip.flightType === 'DIRECT' ? t('transport.flightDirect') : t('transport.flightWithLayover');
    if (trip.flightLayoverCities.length > 0)
      citiesLine = t('itinerary.layovers', { cities: trip.flightLayoverCities.join(', ') });
  } else if (trip.transportMode === 'TRAIN' && trip.trainTripType) {
    variantLabel =
      trip.trainTripType === 'DIRECT'
        ? t('transport.trainDirect')
        : trip.trainTripType === 'WITH_CONNECTION'
          ? t('transport.trainWithConnection')
          : t('transport.trainWithIntermediateStops');
    if (trip.trainStopCities.length > 0)
      citiesLine = t('itinerary.stops', { cities: trip.trainStopCities.join(', ') });
  } else if (trip.transportMode === 'CAR' && trip.carTripFlexibility === 'DETOUR_BY_AGREEMENT') {
    variantLabel = t('transport.carDetour');
  }
  const badgeLabel =
    variantLabel ?? (trip.transportMode ? t(`transport.${trip.transportMode}`) : null);

  return (
    <Section>
      <View style={styles.itineraryHead}>
        <ThemedText type="smallBold" style={styles.dateLabel} numberOfLines={1}>
          {formatLongDate(trip.dates.departureAt, locale)}
        </ThemedText>
        {badgeLabel !== null && trip.transportMode !== null && (
          <View
            style={[
              styles.transportBadge,
              { backgroundColor: dark ? 'rgba(255,153,0,0.18)' : MANGO.fondClair },
            ]}>
            <Ionicons
              name={TRANSPORT_ICONS[trip.transportMode] ?? 'navigate'}
              size={12}
              color={dark ? MANGO.surSombre : MANGO.encreSurFondClair}
            />
            <ThemedText type="small" style={{ color: dark ? MANGO.surSombre : MANGO.encreSurFondClair }}>
              {badgeLabel}
            </ThemedText>
          </View>
        )}
      </View>

      {/* Trois colonnes, UNE grille : heures, rail, lieux partagent les
          mêmes hauteurs de rangée — c'est ce qui garantit que la ville est
          en face de son point. */}
      <View style={styles.timeline}>
        <View style={styles.timelineTimes}>
          <View style={styles.stopRow}>
            <ThemedText type="smallBold" style={styles.time}>
              {departureTime}
            </ThemedText>
          </View>
          <View style={styles.gapRow}>
            {duration !== null && (
              <ThemedText type="small" themeColor="textSecondary">
                {duration}
              </ThemedText>
            )}
          </View>
          <View style={styles.stopRow}>
            <ThemedText type="smallBold" style={styles.time}>
              {arrivalTime}
            </ThemedText>
          </View>
        </View>

        <View style={styles.timelineRail}>
          <View
            style={[
              styles.dotHollow,
              { borderColor: Brand.mango, backgroundColor: theme.background },
            ]}
          />
          <View style={[styles.rail, { backgroundColor: theme.backgroundSelected }]} />
          <View style={[styles.dotFull, { backgroundColor: Brand.mango }]} />
        </View>

        <View style={styles.timelinePlaces}>
          {/* D139 1B — « Ville, Pays », avec la HIÉRARCHIE de D131 : le pays
              deux points plus petit et secondaire, imbriqué dans la ligne de
              la ville. Un pays écrit à la taille de la ville ne diffère que
              par la couleur, et une couleur n'est pas une hiérarchie
              (D99 bis 3, payé sur la carte de résultat le 14/11). */}
          <View style={styles.stopRow}>
            <ThemedText type="smallBold" style={styles.placeCity} numberOfLines={2}>
              {trip.origin.city}
              <ThemedText type="small" themeColor="textSecondary" style={styles.placeCountry}>
                {suffixeDuPays(paysAffiche(trip.origin, locale))}
              </ThemedText>
            </ThemedText>
          </View>
          <View style={styles.gapRow} />
          <View style={styles.stopRow}>
            <ThemedText type="smallBold" style={styles.placeCity} numberOfLines={2}>
              {trip.destination.city}
              <ThemedText type="small" themeColor="textSecondary" style={styles.placeCountry}>
                {suffixeDuPays(paysAffiche(trip.destination, locale))}
              </ThemedText>
            </ThemedText>
          </View>
        </View>
      </View>

      {citiesLine !== null && (
        <ThemedText type="small" themeColor="textSecondary">
          {citiesLine}
        </ThemedText>
      )}
    </Section>
  );
}

function Tripper({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  // Le niveau parle le dictionnaire du PROFIL PUBLIC : un même niveau ne
  // s'écrit pas de deux façons selon l'écran qui le montre (D141 2A).
  const tp = useTranslations('publicProfile');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const { user } = useSession();
  const monTrajet = estMonPropreTrajet({ lecteur: user?.id, proprietaire: trip.tripper?.id });
  // R56.4 / BLO-07 — `blockedByMe` appartient au SERVEUR : le front ne décide
  // d'aucune limite, il reflète (D245).
  const peutDiscuter = discussionProposable(
    relationDeBlocage({ estSonProfil: monTrajet, bloqueParMoi: trip.blockedByMe ?? null })
  );
  const carrier = trip.tripper.carrier;
  // Pitfall 19/09 : le narrowing ne traverse pas une constante booléenne —
  // on capture la VALEUR (le carrier noté), pas le verdict.
  const ratedCarrier = carrier !== null && carrier.ratingsCount > 0 ? carrier : null;

  const co2 = calculateCO2SavedKg(
    trip.transportMode,
    { lat: trip.origin.lat, lng: trip.origin.lng },
    { lat: trip.destination.lat, lng: trip.destination.lng },
    PRICING_EXAMPLE_PARAMS.exampleWeightKg
  );

  return (
    <Section>
      {/* D141 1C — LA RANGÉE DEVIENT UNE PORTE.
          Elle affichait des faits sur une personne et ne menait nulle part :
          un bloc qui donne envie d'en savoir plus sans offrir aucun geste est
          une impasse d'interface. Le profil public existe maintenant
          (`user/[slug]`), donc le chevron cesse d'être un mensonge. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('tripper.openProfile', {
          name: [trip.tripper.firstName, trip.tripper.lastInitial].filter(Boolean).join(' '),
        })}
        onPress={() => router.push(`/user/${trip.tripper.publicSlug}`)}
        style={({ pressed }) => [styles.tripperRow, pressed && { opacity: 0.7 }]}>
        {trip.tripper.avatarUrl ? (
          <Image source={{ uri: trip.tripper.avatarUrl }} style={styles.avatar} />
        ) : (
          <View
            style={[
              styles.avatar,
              styles.avatarFallback,
              { backgroundColor: theme.backgroundElement, borderColor: Brand.mango },
            ]}>
            <ThemedText type="smallBold">
              {getInitials(trip.tripper.firstName, trip.tripper.lastInitial)}
            </ThemedText>
          </View>
        )}
        {/* Le chevron dit la porte. Il était absent tant que l'écran
            n'existait pas — promettre une navigation qui n'existe pas est
            pire que de ne rien promettre (A210). */}
        <View style={styles.tripperIdentity}>
          <ThemedText type="smallBold" style={styles.tripperName} numberOfLines={1}>
            {trip.tripper.firstName}
            {trip.tripper.lastInitial ? ` ${trip.tripper.lastInitial}.` : ''}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {/* D141 1A — LE NIVEAU EST SERVI, PLUS DÉDUIT.
                « Nouveau Voyageur » s'affichait dès que le nombre d'avis
                valait zéro ; c'est faux pour un Voyageur ayant terminé douze
                courses dont aucune note n'est encore révélée — et le
                double-aveugle de D53 produit exactement ce cas. */}
            {ratedCarrier !== null
              ? t('tripper.rating', {
                  rating: formatRating(ratedCarrier.ratingsAvg, intlTagFor(locale)),
                  count: ratedCarrier.ratingsCount,
                })
              : tp(`reputation.carrier.${carrier?.reputationLevel ?? 'NEW'}.label`)}
            {' · '}
            {t('tripper.memberSince', {
              date: formatMemberSince(trip.tripper.memberSince, locale),
            })}
          </ThemedText>
        </View>
        {/* Les deux marqueurs de confiance du Voyageur, à droite de sa
            ligne : le bouclier (profil vérifié) et la pastille Super
            Voyageur. Ils sont rares — ils méritent d'être vus sans
            alourdir. */}
        {carrier !== null && carrier.isVerified && (
          <Ionicons name="shield-checkmark" size={16} color={theme.tint} />
        )}
        {carrier !== null && carrier.isSuperCarrier && (
          <Chip label={t('badges.superTripper')} tone="mango" />
        )}
        <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
      </Pressable>

      {carrier?.bio ? (
        // Deux lignes : une présentation s'entrevoit, elle ne s'étale pas.
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {carrier.bio}
        </ThemedText>
      ) : null}

      {/**
        * **R56.4 — « DISCUTER AVEC X », LE PREMIER DU TÉLÉPHONE.**
        *
        * Il n'en existait AUCUN : `grep` rendait zéro occurrence sur tout
        * `apps/mobile`. Ce n'était donc pas un bouton à réparer comme sur le
        * site (R56.1), c'était **un endroit à choisir** — et le propriétaire a
        * tranché le 16/12 : ici ET sur le profil public, **un seul composant**.
        *
        * Il est posé DANS la section du Voyageur, sous sa présentation : le
        * geste s'adresse à une personne, pas à un trajet. La réservation, elle,
        * vit dans la barre du bas — *deux gestes de poids différents ne se
        * mettent pas côte à côte.*
        *
        * ── LES DEUX CONDITIONS, ET LA SECONDE MANQUAIT SUR LE SITE ──────────
        * `monTrajet` — on ne discute pas avec soi-même (le serveur refuse
        * `SELF_TARGET`, et *un contrôle qui ne peut pas aboutir ne s'affiche
        * pas*, D148 1C) ;
        * `discussionProposable` — BLO-07 : quand J'AI bloqué, le geste
        * disparaît. **Le site ne posait cette garde que sur une de ses deux
        * copies** : la carte d'un trajet proposait « Discuter avec X » pour
        * quelqu'un qu'on avait bloqué, et le profil public le masquait. Corrigé
        * dans le même lot — *partager un composant ne partage pas la question de
        * savoir s'il doit être là.*
        */}
      {!monTrajet && peutDiscuter ? (
        <BoutonDeDiscussion
          membreId={trip.tripper.id}
          prenom={trip.tripper.firstName}
          variante="pleine"
        />
      ) : null}

      {co2 !== null && (
        <View style={styles.co2Row}>
          <Ionicons name="leaf-outline" size={14} color={dark ? '#34D399' : '#047857'} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.co2Text} numberOfLines={1}>
            {t('co2.amount', { kg: roundToTenth(co2) })}
          </ThemedText>
        </View>
      )}
    </Section>
  );
}

function Offer({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';

  const perKgCents =
    trip.pricePerKgCents != null && trip.pricePerKgCents > 0 ? trip.pricePerKgCents : null;
  if (perKgCents === null) return null;

  const remaining = typeof trip.remainingKg === 'number' ? trip.remainingKg : null;
  const exampleKg = PRICING_EXAMPLE_PARAMS.exampleWeightKg;
  const example = estimateShipperTotalCents(perKgCents, exampleKg).totalCents;
  const conditions = new Map((trip.familyConditions ?? []).map((c) => [c.familyKey, c]));

  const refused = FAMILIES.filter(({ key }) => conditions.get(key)?.mode === 'REFUSE');
  const allowed = FAMILIES.filter(({ key }) => conditions.get(key)?.mode !== 'REFUSE');

  return (
    <Section>
      {/* LA carte de l'écran — la seule. Teintée mangue : c'est l'endroit où
          se prend la décision. */}
      <View
        style={[
          styles.priceCard,
          {
            backgroundColor: dark ? 'rgba(255,153,0,0.08)' : '#FFF8EE',
            borderColor: dark ? 'rgba(255,153,0,0.25)' : '#FFE2BC',
          },
        ]}>
        <View style={styles.priceRow}>
          <View style={styles.priceCell}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.overline}>
              {t('offer.perKg')}
            </ThemedText>
            <ThemedText type="smallBold" style={styles.priceValue}>
              {formatPrice(perKgCents, trip.currencyCode, locale)}
              <ThemedText type="small" themeColor="textSecondary">
                /kg
              </ThemedText>
            </ThemedText>
          </View>
          {remaining !== null && (
            <View style={styles.priceCell}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.overline}>
                {t('offer.available')}
              </ThemedText>
              {/* `tint` = teal lisible dans les deux thèmes. */}
              <ThemedText type="smallBold" themeColor="tint" style={styles.priceValue}>
                {remaining}
                <ThemedText type="small" themeColor="textSecondary"> kg</ThemedText>
              </ThemedText>
            </View>
          )}
        </View>

        {/* L'estimation en UNE phrase : le chiffre d'abord, la mention
            « tout compris » en gris — trois paragraphes noyaient le prix. */}
        <ThemedText type="small" themeColor="textSecondary">
          {t('offer.estimateShort', {
            kg: exampleKg,
            price: formatPrice(example, trip.currencyCode, locale),
          })}
        </ThemedText>

        <Disclosure title={t('offer.priceDetails')}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('offer.finalAtBooking')}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('offer.lightParcel', { kg: BILLING_FLOOR_KG })}
          </ThemedText>
          {trip.checkedBag23PriceCents ? (
            <View style={styles.row}>
              <ThemedText type="small" style={styles.rowLabel}>
                {t(`offer.bagNames.${bagLabelKey('CHECKED_BAG_23KG', trip.transportMode)}`)}
              </ThemedText>
              <ThemedText type="smallBold">
                {formatPriceShort(trip.checkedBag23PriceCents, trip.currencyCode, locale)}
              </ThemedText>
            </View>
          ) : null}
          {trip.cabinBag12PriceCents ? (
            <View style={styles.row}>
              <ThemedText type="small" style={styles.rowLabel}>
                {t(`offer.bagNames.${bagLabelKey('CABIN_BAG_12KG', trip.transportMode)}`)}
              </ThemedText>
              <ThemedText type="smallBold">
                {formatPriceShort(trip.cabinBag12PriceCents, trip.currencyCode, locale)}
              </ThemedText>
            </View>
          ) : null}
        </Disclosure>
      </View>

      <ThemedText type="smallBold" style={styles.blockTitle}>
        {t('offer.title', { firstName: trip.tripper.firstName })}
      </ThemedText>
      {/* Ce que le Voyageur ACCEPTE : c'est l'information utile. Ce qu'il
          refuse se replie — huit familles affichées, c'étaient huit lignes
          de bruit pour une qui concerne l'expéditeur.

          R29 / D286 — ET CE QU'IL ACCEPTE SE REPLIE AUSSI, au-delà de TROIS
          LIGNES. Vu à l'écran le 11/12 : huit familles acceptées remplissent
          quatre lignes de pastilles, et le prix — l'information qu'on vient
          chercher — se retrouve poussé hors de l'écran. */}
      <FamillesAcceptees allowed={allowed} conditions={conditions} dark={dark} />
      {refused.length > 0 && (
        <Disclosure title={t('offer.refusedFamilies')} count={refused.length}>
          <View style={styles.familyWrap}>
            {refused.map(({ key, icon }) => (
              <View
                key={key}
                style={[
                  styles.familyChip,
                  { backgroundColor: theme.backgroundElement, borderColor: 'transparent' },
                ]}>
                <Ionicons name={icon} size={12} color={theme.textSecondary} />
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  style={styles.struck}
                  numberOfLines={1}>
                  {t(`offer.family.${key}`)}
                </ThemedText>
              </View>
            ))}
          </View>
        </Disclosure>
      )}
    </Section>
  );
}

function LegacyCategories({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  const locale = useLocale() as SupportedLocale;

  // Le moteur PER_KG a son propre bloc : celui-ci est la fiche legacy.
  const perKg = trip.pricePerKgCents != null && trip.pricePerKgCents > 0;
  if (perKg || trip.categoryConditions.length === 0) return null;

  return (
    <Section title={t('categories.title', { firstName: trip.tripper.firstName })}>
      {trip.categoryConditions.map((cond) => (
        <View key={cond.category} style={styles.row}>
          <ThemedText type="small" style={styles.rowLabel}>
            {t(`categories.label.${cond.category}`)}
          </ThemedText>
          <ThemedText type="smallBold">
            {formatPriceShort(cond.priceAmountCents, trip.currencyCode, locale)}
          </ThemedText>
        </View>
      ))}
    </Section>
  );
}

/** Un lieu = une LIGNE (icône, titre · détail, souplesse à droite). Les
 *  cartes bordées de la première version faisaient quatre pavés pour quatre
 *  informations d'une ligne chacune. */
function PlaceRow({ point }: { point: TripLocationPoint }) {
  const t = useTranslations('tripDetail');
  const theme = useTheme();

  const flexLabel =
    point.flexibility === 'RADIUS'
      ? point.radiusKm
        ? t('locations.flex.RADIUS', { km: point.radiusKm })
        : null
      : t(`locations.flex.${point.flexibility}`);

  return (
    <View style={styles.placeRow}>
      <Ionicons
        name={LOCATION_ICONS[point.kind] ?? DEFAULT_LOCATION_ICON}
        size={16}
        color={theme.textSecondary}
      />
      <View style={styles.placeTexts}>
        <ThemedText type="small" numberOfLines={1}>
          {t(`locations.kind.${point.kind}`)}
          {point.details ? (
            <ThemedText type="small" themeColor="textSecondary">
              {' · '}
              {point.details}
            </ThemedText>
          ) : null}
        </ThemedText>
      </View>
      {flexLabel !== null && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.placeFlex}>
          {flexLabel}
        </ThemedText>
      )}
    </View>
  );
}

function Places({ trip }: { trip: PublicTrip }) {
  const t = useTranslations('tripDetail');
  if (trip.pickupLocations.length === 0 && trip.deliveryLocations.length === 0) return null;

  return (
    <Section title={t('locations.title')}>
      {trip.pickupLocations.length > 0 && (
        <View style={styles.placeGroup}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.overline}>
            {t('locations.pickupTitle')}
          </ThemedText>
          {trip.pickupLocations.map((point, index) => (
            <PlaceRow key={`pickup-${point.kind}-${index}`} point={point} />
          ))}
        </View>
      )}
      {trip.deliveryLocations.length > 0 && (
        <View style={styles.placeGroup}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.overline}>
            {t('locations.deliveryTitle')}
          </ThemedText>
          {trip.deliveryLocations.map((point, index) => (
            <PlaceRow key={`delivery-${point.kind}-${index}`} point={point} />
          ))}
        </View>
      )}
    </Section>
  );
}

function ConditionBullet({ ok, children }: { ok: boolean; children: string }) {
  const theme = useTheme();
  return (
    <View style={styles.bullet}>
      <Ionicons
        name={ok ? 'checkmark' : 'close'}
        size={14}
        color={ok ? theme.tint : theme.textSecondary}
      />
      <ThemedText type="small" themeColor="textSecondary" style={styles.bulletText}>
        {children}
      </ThemedText>
    </View>
  );
}

function Conditions() {
  const t = useTranslations('tripDetail');
  // D259 — les interdits ont leur dictionnaire, le même nom sur les deux fronts.
  const tInterdits = useTranslations(NAMESPACE_DES_INTERDITS);
  return (
    <Section>
      {/* Replié : c'est ce qu'on lit APRÈS avoir choisi, pas avant. */}
      <Disclosure title={t('conditions.title')}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.overline}>
          {t('conditions.cancellationTitle')}
        </ThemedText>
        <ConditionBullet ok>{t('conditions.cancellationFull')}</ConditionBullet>
        <ConditionBullet ok>{t('conditions.cancellationHalf')}</ConditionBullet>
        <ConditionBullet ok={false}>{t('conditions.cancellationNone')}</ConditionBullet>
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={[styles.overline, styles.conditionsSecondTitle]}>
          {tInterdits(CLE_TITRE_DES_INTERDITS)}
        </ThemedText>
        {/* **D259 — LA LISTE VIENT DE SA SOURCE, elle n'est plus une phrase.**
            Elle était écrite ici, et une AUTRE version, plus courte de trois
            entrées, était écrite dans la case que le Voyageur coche au moment
            de prendre le colis. *Une source de vérité qu'on n'importe pas est
            un commentaire* (D110). */}
        <ThemedText type="small" themeColor="textSecondary">
          {ligneDesInterdits(tInterdits)}
        </ThemedText>
      </Disclosure>
    </Section>
  );
}

/* ── R29 / D286 — les familles acceptées, repliées au-delà de trois lignes ── */

/**
 * **« LES TROIS PREMIÈRES LIGNES » SE MESURE, IL NE SE COMPTE PAS.**
 *
 * Les familles sont des pastilles en flux, de largeurs différentes : le nombre
 * qui tient sur une ligne dépend de la largeur de l'écran, de la langue et de
 * la taille de police choisie par le membre. *« Trois lignes » n'est donc pas
 * « six pastilles »* — ce serait juste sur un iPhone 15 en français et faux
 * partout ailleurs.
 *
 * Chaque pastille dit donc **où elle s'est posée** (`onLayout`), et une règle
 * pure regroupe par ordonnée (`repartirParLignes`). C'est la démarche de D103
 * (les encarts mesurés plutôt que devinés) : *un nombre qui dépend de l'écran se
 * demande à l'écran.*
 *
 * ── LA LIMITE, ÉCRITE ───────────────────────────────────────────────────────
 * Le pli arrive **après** la première passe de mise en page : au tout premier
 * rendu du bloc, les huit pastilles sont visibles le temps d'une image. *Montrer
 * moins avant de savoir ferait sauter le bloc à la mesure* — on préfère un pli
 * qui se referme à une liste qui s'ouvre.
 */
function FamillesAcceptees({
  allowed,
  conditions,
  dark,
}: {
  allowed: readonly { key: string; icon: ComponentProps<typeof Ionicons>['name'] }[];
  conditions: Map<string, TripFamilyCondition>;
  dark: boolean;
}) {
  const t = useTranslations('tripDetail');
  const theme = useTheme();
  const [mesures, setMesures] = useState<readonly MesureDePastille[]>([]);
  const [ouvert, setOuvert] = useState(false);

  /**
   * On ne garde la mesure que si elle CHANGE : `onLayout` repasse à chaque
   * rotation, à chaque changement de police, et poser un état identique à
   * chaque passe ferait boucler le rendu. *Une lecture qui écrit la même valeur
   * n'est pas inoffensive : elle réveille tout l'arbre.*
   */
  const noter = useCallback((cle: string, y: number) => {
    setMesures((avant) => {
      const connue = avant.find((m) => m.cle === cle);
      if (connue !== undefined && Math.abs(connue.y - y) < 0.5) return avant;
      return [...avant.filter((m) => m.cle !== cle), { cle, y }];
    });
  }, []);

  /** L'ordre RENDU, pas l'ordre de mesure : les pastilles ne se retrient pas. */
  const dansLOrdre = allowed
    .map(({ key }) => mesures.find((m) => m.cle === key))
    .filter((m): m is MesureDePastille => m !== undefined);
  const { repliees } = repartirParLignes(dansLOrdre);
  const onReplie = vautLaPeineDeReplier(repliees);
  const caches = new Set(onReplie && !ouvert ? repliees : []);

  return (
    <View>
      <View style={styles.familyWrap}>
        {allowed.map(({ key, icon }) => {
          if (caches.has(key)) return null;
          const condition = conditions.get(key);
          const surcharge = condition?.mode === 'SURCHARGE';
          const color = surcharge ? (dark ? MANGO.surSombre : MANGO.encreSurFondClair) : theme.text;
          return (
            <View
              key={key}
              onLayout={(e) => noter(key, e.nativeEvent.layout.y)}
              style={[
                styles.familyChip,
                surcharge
                  ? {
                      backgroundColor: dark ? 'rgba(255,153,0,0.12)' : MANGO.fondClair,
                      borderColor: 'rgba(255,153,0,0.45)',
                    }
                  : { backgroundColor: theme.backgroundElement, borderColor: 'transparent' },
              ]}>
              <Ionicons name={icon} size={12} color={color} />
              <ThemedText type="small" style={{ color }} numberOfLines={1}>
                {t(`offer.family.${key}`)}
              </ThemedText>
              {surcharge && (
                <ThemedText type="smallBold" style={{ color }}>
                  {t('offer.surcharge', { pct: condition?.surchargePct ?? 0 })}
                </ThemedText>
              )}
            </View>
          );
        })}
      </View>
      {/* **LE LIBELLÉ DIT COMBIEN, pas « voir plus ».** Demandé en recette :
          *« pas voir plus, plutôt Afficher les x(nbre) autres »*. Et c'est plus
          juste — *« voir plus » ne dit pas s'il reste une ligne ou dix, donc il
          ne permet pas de décider si l'on veut l'ouvrir.* */}
      {onReplie && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: ouvert }}
          onPress={() => setOuvert((v) => !v)}
          style={({ pressed }) => [styles.disclosureHead, pressed && styles.pressed]}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.disclosureTitle}>
            {ouvert
              ? t('offer.familiesLess')
              : t('offer.familiesMore', { count: repliees.length })}
          </ThemedText>
          <Ionicons
            name={ouvert ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={theme.textSecondary}
          />
        </Pressable>
      )}
    </View>
  );
}

/* ── La barre d'action collante ──────────────────────────────────────────── */

const BOTTOM_BAR_HEIGHT = 56;

function BottomBar({
  trip,
  background,
  border,
}: {
  trip: PublicTrip;
  background: string;
  border: string;
}) {
  const t = useTranslations('tripDetail');
  const tBlocage = useTranslations('blocage');
  const locale = useLocale() as SupportedLocale;
  const insets = useSafeAreaInsets();
  const { status, user } = useSession();
  const monTrajet = estMonPropreTrajet({ lecteur: user?.id, proprietaire: trip.tripper?.id });
  /**
   * D245 / BLO-07 — le serveur tranche, l'écran reflète. On ne recoupe pas
   * `blockedByMe` avec autre chose : *le front ne décide d'aucune limite, il
   * reflète ce que l'API sert* (règle du dépôt).
   *
   * `monTrajet` l'emporterait de toute façon (on ne se bloque pas soi-même),
   * mais l'ordre des branches le rend lisible : bloqué d'abord, parce que
   * c'est le seul cas où la réservation est IMPOSSIBLE côté serveur.
   */
  const bloqueParMoi = trip.blockedByMe === true;
  const slugDuVoyageur = trip.tripper?.publicSlug ?? null;

  /**
   * **R25.2 / D282 — LA VUE PROPRIÉTAIRE, lue UNIQUEMENT si c'est mon trajet.**
   *
   * La fiche lit `GET /trips/:id/public`, qui ne porte pas `allowedActions` :
   * elle sait « c'est mon trajet » et pas « puis-je le modifier ». Cet appel
   * rapporte les deux choses dont le bouton a besoin — le DROIT (la machine à
   * états du serveur) et les DONNÉES à présaisir, dans la projection que le
   * mapper inverse sait déjà relire.
   *
   * `null` tant qu'on ne sait pas : *« rien » et « on ne sait pas » ne sont pas
   * le même « rien »* (D156). Le bouton n'apparaît donc pas avant la réponse,
   * plutôt que d'apparaître et de se révéler menteur.
   */
  const [monTrajetServeur, setMonTrajetServeur] = useState<TrajetDuProprietaire | null>(null);

  useEffect(() => {
    if (!monTrajet) return;
    let vivant = true;
    void (async () => {
      try {
        const relu = await getMonTrajet(trip.id);
        if (vivant) setMonTrajetServeur(relu);
      } catch {
        // Un échec ne doit pas abîmer la fiche : elle se lit sans ce bloc.
        // *Un écran qui tombe parce qu'une option n'a pas pu charger punit le
        // lecteur pour un bouton qu'il n'avait pas demandé.*
      }
    })();
    return () => {
      vivant = false;
    };
  }, [monTrajet, trip.id]);

  const jePeuxLeModifier = jePeuxModifier(monTrajetServeur);

  /**
   * **Le geste : poser le brouillon relu, puis pousser le tunnel.** La règle
   * pure décide (quoi poser, où aller), l'écran agit — la forme de
   * `gesteDuParcoursVoyageur` (D275) et de `gesteDuBouton` (D279).
   */
  const gerer = useCallback(() => {
    if (monTrajetServeur === null) return;
    const reprise = repriseDuTrajet(monTrajetServeur);
    remplacerLeBrouillon(reprise.brouillon);
    router.push(reprise.route);
  }, [monTrajetServeur]);

  const perKgCents =
    trip.pricePerKgCents != null && trip.pricePerKgCents > 0 ? trip.pricePerKgCents : null;

  /**
   * Retour de la feuille d'auth : on REPREND le geste au lieu de le faire
   * refaire. C'est ce que fait le site, qui revient directement dans le
   * wizard après « Connecte-toi pour réserver » (A58). L'attente est nettoyée
   * au démontage : elle appartient à cet écran, pas à l'application.
   */
  useEffect(() => {
    if (status !== 'authenticated') return;
    if (!takePendingBooking(trip.id)) return;
    router.push({ pathname: '/booking/parcel', params: { tripId: trip.id } });
  }, [status, trip.id]);

  useEffect(() => () => clearPendingBooking(trip.id), [trip.id]);

  /**
   * LA PORTE D'IDENTITÉ EST ICI, à l'entrée du tunnel — pas au paiement.
   * Le commentaire qui précédait annonçait une porte « au destinataire » qui
   * n'a jamais été écrite : le mur tombait donc à l'écran ⑦, après huit
   * écrans remplis, et le site ne fait pas cela (A58, RG-C-12). Pendant
   * l'amorçage de session (`loading`), on ne tranche pas : ouvrir la
   * connexion à un membre déjà connecté serait pire que d'attendre 200 ms.
   */
  const onReserve = () => {
    if (status === 'loading') return;
    if (status !== 'authenticated') {
      setPendingBooking(trip.id);
      router.push('/login');
      return;
    }
    router.push({ pathname: '/booking/parcel', params: { tripId: trip.id } });
  };

  return (
    <View
      style={[
        styles.bottomBar,
        {
          backgroundColor: background,
          borderTopColor: border,
          paddingBottom: Math.max(insets.bottom, Spacing.two),
        },
      ]}>
      <View style={styles.bottomPrice}>
        <ThemedText type="smallBold" style={styles.bottomPriceValue}>
          {perKgCents !== null
            ? formatPrice(perKgCents, trip.currencyCode, locale)
            : formatPrice(trip.minPriceCents ?? 0, trip.currencyCode, locale)}
          <ThemedText type="small" themeColor="textSecondary">
            {perKgCents !== null ? '/kg' : ''}
          </ThemedText>
        </ThemedText>
      </View>
      {/* **D148 1C — SUR SON PROPRE TRAJET, LE CTA DIT LA VÉRITÉ AVANT LE TUNNEL.**
          Il lançait la réservation ; le serveur la refuse (`OWN_TRIP`), mais
          seulement à la fin, une fois le colis décrit et le destinataire saisi.
          *Un parcours qui s'ouvre pour être refusé au bout est pire qu'un
          parcours fermé : il fait travailler avant de dire non.*

          La barre garde sa place au pixel près — on remplace le CONTENU, pas la
          structure : « C'est ton trajet » et une sortie vers « Mes trajets ».
          Le libellé est MOT POUR MOT celui du site (D126 ②), pas une phrase
          inventée pour le téléphone. */}
      {bloqueParMoi ? (
        /* **D245 / BLO-07 — LA PAGE RESTE LISIBLE, LE GESTE DISPARAÎT.**

           Même forme que la barre « c'est ton trajet » juste en dessous, et
           pour la même raison (D148 1C) : *un parcours qui s'ouvre pour être
           refusé au bout est pire qu'un parcours fermé.* Ici le serveur
           répondrait 409 `BLOCKED` au paiement.

           Et le geste n'est pas simplement absent : il DIT pourquoi, et il
           mène là où on peut le défaire — *un geste retiré sans un mot se
           cherche* (D104). La page du trajet, elle, ne cache rien : la masquer
           mentirait sur son existence, et un lien partagé cesserait de
           fonctionner sans raison dicible. */
        <View style={styles.bottomOwner}>
          <View style={styles.bottomOwnerTexte}>
            <ThemedText type="smallBold" numberOfLines={1}>
              {tBlocage('etatBloque')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
              {tBlocage('reservationRetiree')}
            </ThemedText>
          </View>
          {slugDuVoyageur === null ? null : (
            <BoutonPrincipal
              libelle={tBlocage('debloquer')}
              onPressAction={() => router.push({ pathname: '/user/[slug]', params: { slug: slugDuVoyageur } })}
              style={styles.bottomLarge}
            />
          )}
        </View>
      ) : monTrajet ? (
        /* **R25.1 bis / D283 — LE BLOC DE TEXTE EST PARTI, ET IL CASSAIT LA
           RANGÉE.**

           Il disait « C'est ton trajet » puis « Les Expéditeurs voient cette
           page telle quelle. » — deux lignes pour dire ce que la page montre
           déjà : on est sur son propre trajet, et une page publique est
           publique. *Un texte qui décrit ce que l'écran montre occupe la place
           de ce qui permettrait d'agir.*

           **Et il causait le défaut vu à l'écran** : la rangée est un `row` dont
           les DEUX enfants portaient `flexShrink: 1` sans `minWidth: 0`. Le bloc
           de texte gardait sa largeur de contenu, le second était écrasé — une
           phrase rendue **un caractère par ligne**, à la verticale. C'est le
           piège que `CLAUDE.md` nomme sur les grilles du site (« déclarer
           `min-w-0` sur les cellules »), transposé à une barre native.

           *La correction qui enlève la cause vaut mieux que celle qui ajoute une
           contrainte* : la rangée n'a plus qu'un enfant, donc plus rien à
           écraser. */
        <View style={styles.bottomOwner}>
          {/* **R25.1 → R25.3 / D282.** Trois changements, et le troisième est
              une règle SERVEUR qu'on reflète :

              ① le libellé devient « Gérer » : le titre juste au-dessus dit déjà
                 « C'est ton trajet », et *un libellé qui répète son contexte
                 vole la place de ce qu'il pourrait dire* ;
              ② il mène au TUNNEL, présaisi, au lieu de `/trips/mine` — *un
                 bouton posé sur une fiche qui renvoie à la liste d'où l'on
                 vient fait reculer d'un écran pour avancer d'un geste* ;
              ③ il n'apparaît que si le serveur autorise `edit`. Un trajet
                 RÉSERVÉ est intouchable (pattern BlaBlaCar strict), et le refus
                 tomberait après dix écrans re-remplis. L'écran DIT pourquoi
                 plutôt que de promettre. */}
          {jePeuxLeModifier ? (
            /* **R25.7 / D283 bis — LE BOUTON NE PORTE AUCUNE LARGEUR, et c'est
               la doctrine de ce fichier.** D203 est citée dix lignes plus bas :
               *« la LARGEUR appartient à la mise en page, pas au bouton »*. Mon
               premier jet lui donnait `flex: 1`, et il mangeait toute la barre.

               Sans style, il prend la largeur de son libellé, et le
               `justifyContent: 'flex-end'` de la rangée le pose à DROITE —
               exactement la forme du « Continuer » du tunnel, où le CTA n'a lui
               non plus aucun style et où c'est le bloc de GAUCHE qui porte le
               `flex: 1`. *Quand deux écrans doivent se ressembler, on copie leur
               STRUCTURE, pas leurs dimensions.* */
            <BoutonPrincipal libelle={t('owner.manage')} onPressAction={gerer} />
          ) : monTrajetServeur !== null ? (
            /* **UNE PHRASE N'EST PAS UN BOUTON**, et elle ne porte donc pas le
               style d'un bouton : `bottomLarge` est fait pour un geste qui prend
               la place qui RESTE dans une barre en `space-between`. Appliqué à
               une phrase de deux lignes, il l'écrasait. *Un style emprunté à un
               autre rôle marche jusqu'au premier contenu qui ne lui ressemble
               pas.* */
            <ThemedText type="small" themeColor="textSecondary" style={styles.bottomPhrase}>
              {t('owner.reserved')}
            </ThemedText>
          ) : null}
        </View>
      ) : (
        /* La promesse d'A213 est tenue : la pastille grise « Bientôt
           réservable » devient le CTA mangue, à la place EXACTE qui lui était
           réservée. Le parcours s'ouvre sur sa première étape (le colis),
           derrière la porte d'identité. */
        <BoutonPrincipal libelle={t('bar.book')} onPressAction={onReserve} style={styles.bottomLarge} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingTop: Spacing.two,
  },
  /* Hero */
  hero: {
    gap: Spacing.one,
    paddingBottom: Spacing.three,
  },
  route: {
    fontSize: 26,
    lineHeight: 36,
  },
  routeArrow: {
    color: Brand.mango,
    fontSize: 24,
    fontFamily: Font.extrabold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  /* Sections */
  section: {
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sectionTitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  blockTitle: {
    fontSize: 15,
    lineHeight: 22,
    paddingTop: Spacing.two,
  },
  overline: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: Font.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  disclosureHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  disclosureTitle: {
    flex: 1,
  },
  disclosureBody: {
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
  /* Itinéraire */
  itineraryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  dateLabel: {
    fontSize: 14,
    flexShrink: 1,
  },
  transportBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
  },
  timeline: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  timelineTimes: {
    width: 50,
    alignItems: 'flex-end',
  },
  timelineRail: {
    width: 12,
    alignItems: 'center',
    // Le point se centre sur la rangée : (hauteur de rangée − point) / 2.
    paddingVertical: (STOP_ROW_HEIGHT - 12) / 2,
  },
  timelinePlaces: {
    flex: 1,
  },
  stopRow: {
    height: STOP_ROW_HEIGHT,
    justifyContent: 'center',
  },
  gapRow: {
    height: STOP_GAP_HEIGHT,
    justifyContent: 'center',
  },
  time: {
    fontSize: 17,
    lineHeight: 23,
  },
  dotHollow: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  rail: {
    width: 2,
    flex: 1,
  },
  dotFull: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  placeCountry: {
    // Pas de `fontWeight` : la graisse vient de la FAMILLE (règle du dépôt).
    // Il ne reste que la TAILLE, et elle vient de `lib/ville-et-pays.ts` —
    // un littéral recopié diverge (D110).
    fontSize: TAILLE_DU_PAYS,
  },
  placeCity: {
    fontSize: 17,
    lineHeight: 23,
  },
  /* Voyageur */
  tripperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  tripperIdentity: {
    flex: 1,
    gap: 1,
  },
  tripperName: {
    fontSize: 15,
  },
  co2Row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  co2Text: {
    flex: 1,
  },
  /* Offre */
  priceCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  priceRow: {
    flexDirection: 'row',
    gap: Spacing.four,
  },
  priceCell: {
    flex: 1,
    gap: 2,
  },
  priceValue: {
    fontSize: 26,
    lineHeight: 36,
  },
  familyWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  familyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chip: {
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
  },
  chipTeal: {
    backgroundColor: 'rgba(15, 118, 110, 0.14)',
  },
  chipMango: {
    backgroundColor: 'rgba(255, 153, 0, 0.16)',
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rowLabel: {
    flex: 1,
  },
  /* Lieux */
  placeGroup: {
    gap: Spacing.one,
    paddingTop: Spacing.one,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: 6,
  },
  placeTexts: {
    flex: 1,
  },
  placeFlex: {
    flexShrink: 0,
  },
  /* Conditions */
  bullet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  bulletText: {
    flex: 1,
  },
  conditionsSecondTitle: {
    paddingTop: Spacing.two,
  },
  /* Signalement */
  reportLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.four,
  },
  reportLabel: {
    textDecorationLine: 'underline',
  },
  /* Barre collante */
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  /**
   * D203 — la LARGEUR appartient à la mise en page, pas au bouton : dans une
   * barre collante en `space-between`, le geste prend la place qui reste.
   * Le bouton, lui, ne sait rien de sa largeur (il n'expose ni `height` ni
   * `borderRadius` — c'est tout l'objet du lot).
   */
  bottomLarge: { flexShrink: 1 },
  bottomPrice: {
    gap: 1,
  },
  bottomPriceValue: {
    fontSize: 22,
    lineHeight: 30,
  },
  // D148 1C — l'état du propriétaire occupe la place EXACTE du CTA : la barre
  // ne bouge pas d'un pixel selon qui regarde. Un écran dont la structure
  // dépend du lecteur se mesure deux fois et se corrige deux fois.
  bottomOwner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.three,
  },
  /** La branche « bloqué » garde ce style : elle n'est pas touchée par ce lot,
   *  et son second enfant est un bouton COURT (« Débloquer »), pas une phrase. */
  bottomOwnerTexte: { flexShrink: 1 },
  /**
   * R25.7 / D283 bis — une **PHRASE** occupe la largeur et revient à la ligne.
   *
   * Le **geste**, lui, ne porte AUCUN style : D203 (dix lignes plus haut) dit
   * que *la largeur appartient à la mise en page, pas au bouton*, et le
   * `justifyContent: 'flex-end'` de la rangée le pose à droite à la largeur de
   * son libellé — la forme exacte du « Continuer » du tunnel.
   */
  bottomPhrase: { flex: 1 },
  /* États */
  spinner: {
    paddingTop: Spacing.five,
  },
  stateBlock: {
    gap: Spacing.two,
    paddingTop: Spacing.five,
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});

/**
 * D139 1A — LE CODE EST LE FAIT, LE NOM EST UN AFFICHAGE.
 *
 * `Trip` stocke le pays DEUX FOIS : `originCountry` (« Affichage
 * (locale-dependent) », dit le schéma) et `originCountryCode` (ISO 3166-1).
 * Rien n'oblige à remplir l'un ou l'autre, et **mesuré le 29/11 sur les 45
 * trajets vivants : 12 ont les deux, 17 le nom seul, 13 le code seul, 3
 * aucun**. Chaque front lisait une colonne différente et était donc aveugle
 * sur un sous-ensemble différent — cet écran ne lisait que `country`, et
 * n'avait jamais rien montré sur treize trajets.
 *
 * On part du CODE : il est indépendant de la langue, et `countryName` en tire
 * le nom dans celle du lecteur (D108 — un nom stocké est figé dans la langue
 * de celui qui a publié). Le nom stocké n'est qu'un REPLI, pour les trajets
 * qui n'ont que lui ; il disparaîtra avec le lot qui réparera la donnée
 * (D139 3A).
 *
 * **D140 — IL A DISPARU, ET C'EST MESURÉ.** Le serveur remplit désormais le
 * code à l'écriture, et le script de réparation a complété 18 trajets : sur
 * les 45 vivants, 42 portent les deux codes et les 3 restants n'ont AUCUN nom
 * de pays — le repli ne pouvait donc plus rien servir. Un repli que la donnée
 * rend inatteignable est du code mort qui ressemble à un filet.
 */
/**
 * `, Pays` — ou rien. La virgule appartient au pays : elle ne s'affiche
 * jamais sans lui (troisième fois dans ce dépôt — D100 3B, D127, D130).
 * `SEPARATEUR_VILLE_PAYS` vient de la règle partagée, jamais recopié.
 */
function suffixeDuPays(pays: string | null): string {
  return pays ? `${SEPARATEUR_VILLE_PAYS}${pays}` : '';
}

function paysAffiche(
  lieu: { countryCode: string | null },
  locale: string
): string | null {
  return countryName(lieu.countryCode, locale);
}
