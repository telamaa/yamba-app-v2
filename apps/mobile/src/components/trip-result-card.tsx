/**
 * trip-result-card.tsx — une carte de résultat de recherche (lot résultats).
 * ==========================================================================
 * Design ÉPURÉ « V2 drapeaux », validé sur maquette le 28/09 au soir
 * (`context/captures/proposition-carte-epuree.png`) — supersède la
 * transposition littérale de la carte web (trop chargée : 11 éléments) :
 * — en-tête : pastille transport · date · alerte places (≤ 3) · CŒUR (D46) ;
 * — la ROUTE en pleine largeur, en gras : « 🇫🇷 Paris → 🇨🇬 Brazzaville » —
 *   le pays devient un DRAPEAU (zéro ligne consommée, lève Congo/RDC),
 *   TOUJOURS affiché, trajet intérieur compris (17/10 : supersède la règle
 *   « international seulement » du 16/10 — voir la dérivation plus bas), les
 *   villes longues passent à la ligne, jamais tronquées ;
 * — DEUX lignes de trajet (16/10) : « 01:51 → 07:51⁺¹ », puis « 7 h ·
 *   Direct » — quand, puis combien de temps ;
 * — à droite : le prix au kilo, l'EXEMPLE honnête dessous (« ≈ 11 € pour
 *   2 kg » — les planchers D32/D16 font qu'un petit colis ne coûte PAS son
 *   poids × le kilo), les kg dispo en teal (info de décision) ;
 * — pied : avatar (photo/initiales, anneau mangue superTripper), « Prénom N.
 *   · ★ 4,8 (12) » ou « Nouveau Voyageur », badge vues (allumé à 15 vues,
 *   « Populaire » à 20, D5/C-PR6), chevron. Les mini-catégories vivent sur
 *   la fiche.
 * Que du VRAI (RG-MOB-1) : tout vient du DTO serveur. Le cœur bascule en
 * OPTIMISTE puis l'API tranche ; visiteur → feuille de connexion. La carte
 * OUVRE la fiche (`/trip/[id]`), vue comptée par le serveur.
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useLocale, useTranslations } from 'use-intl';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { addTripFavorite, removeTripFavorite } from '@/lib/api/favorite.api';
import { MANGO } from '@/lib/charte-de-couleurs';
import { REFUS } from '@/lib/couleurs';
import { oublierLEcart, poserLEcart, useFavori } from '@/lib/favoris-state'; // D148 1A
import { ApiError } from '@/lib/api/client';
import type { TripSearchResult } from '@/lib/api/search.api';
import { countryFlag, countryName } from '@/lib/country-name';
import {
  billedKg,
  estimateShipperTotalCents,
  formatMoney,
  formatMoneyFromCents,
  PRICING_EXAMPLE_PARAMS,
} from '@/lib/pricing-example';
import { useSession } from '@/lib/session-context';
import { getInitials, isPopular, showsViews } from '@/lib/trip-format';
import { formatRating, intlTagFor } from '@/lib/number-format';

/**
 * D99 3A — en dessous de ce seuil, la place restante CONTRAINT et mérite d'être
 * dite ; au-dessus, c'est du décor. Même valeur que sur le site.
 */
const LOW_CAPACITY_KG = 5;

export function TripResultCard({
  trip,
  poidsChoisiKg = null,
}: {
  trip: TripSearchResult;
  /**
   * **LE POIDS QUE LE MEMBRE A CHOISI — PAS CELUI QUE LE SERVEUR A UTILISÉ.**
   * Ce sont DEUX faits distincts, et c'est la distinction que le site tient
   * depuis D99 bis : `item.weightKg` (du DTO) dit *pour quel poids le prix a été
   * calculé* — il est TOUJOURS présent, puisque le serveur applique un poids par
   * défaut ; cette prop-ci dit *si quelqu'un l'a demandé*.
   *
   * **Mesuré à l'écran** : les lire comme un seul fait faisait annoncer « Pour
   * ton colis de 2,3 kg » sur une recherche où aucun poids n'avait été posé.
   * *Un écho du serveur n'est pas une intention du membre* — même famille que le
   * `null` contre l'absent payé six fois sur Mongo, et que D106 sur l'état d'écran.
   *
   * `null` par défaut : les écrans sans contrôle de poids (Favoris) n'ont rien à
   * passer, et leur silence veut dire « personne n'a choisi ».
   */
  poidsChoisiKg?: number | null;
}) {
  const t = useTranslations('search');
  const locale = useLocale();
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const accents = dark ? Accents.dark : Accents.light;
  const { status } = useSession();

  /**
   * **D148 1A — LE CŒUR NE VIT PLUS DANS CETTE CARTE.** Il vivait dans un
   * `useState` local : l'optimisme marchait ici et ne pouvait rien propager —
   * ni vers l'écran Favoris, ni vers le détail, ni vers une autre carte du même
   * trajet. *Trois symptômes rapportés, une seule cause.*
   *
   * `useFavori` lit la mémoire de processus partagée (`favoris-state.ts`) et
   * retombe sur ce que le serveur a dit. Tous les écrans qui montrent ce trajet
   * suivent, sans qu'aucun ne se rafraîchisse.
   *
   * `favoritePending` reste LOCAL, et c'est voulu : il décrit l'état de CE
   * bouton pendant l'appel, pas celui du trajet. Deux cartes du même trajet
   * peuvent très bien n'avoir qu'un seul bouton en attente.
   */
  const favorite = useFavori(trip.id, trip.isFavorite);
  const [favoritePending, setFavoritePending] = useState(false);

  const toggleFavorite = async () => {
    if (favoritePending) return;
    if (status !== 'authenticated') {
      // Visiteur : la feuille de connexion (équivalent natif de l'AuthGateModal).
      router.push('/login');
      return;
    }
    const next = !favorite;
    poserLEcart(trip.id, next);
    setFavoritePending(true);
    try {
      await (next ? addTripFavorite(trip.id) : removeTripFavorite(trip.id));
    } catch (err) {
      // On OUBLIE l'écart au lieu de l'inverser : inverser supposerait qu'on
      // connaît l'état d'origine, alors que `trip.isFavorite` le porte déjà.
      // *On n'invente pas une vérité qu'on a déjà sous la main.*
      oublierLEcart(trip.id);
      const code = err instanceof ApiError ? err.code : null;
      Alert.alert(
        code === 'OWN_TRIP'
          ? t('card.favoriteOwnTrip')
          : code === 'TRIP_NOT_FAVORITABLE'
            ? t('card.favoriteNotFavoritable')
            : t('card.favoriteError')
      );
    } finally {
      setFavoritePending(false);
    }
  };

  // Le drapeau est SYSTÉMATIQUE, trajet intérieur compris — arbitrage du 17/10,
  // qui supersède celui du 16/10 (« il n'apprend rien quand il est le même deux
  // fois »). Le raisonnement qui tranche : TOUT LE MONDE N'HABITE PAS EN FRANCE.
  // Pour un Expéditeur à Douala, « Paris → Orléans » ne dit le pays que par le
  // drapeau ; et deux fois le même drapeau EST l'information — c'est un trajet
  // intérieur, celui qui cherche à envoyer vers l'étranger le voit d'un coup
  // d'œil. À l'international, il lève en plus Congo/RDC. Même règle sur le web
  // (« Trajet sélectionné » du tunnel, countryFlag dans lib/country-name).
  const fromFlag = countryFlag(trip.fromCountryCode);
  const toFlag = countryFlag(trip.toCountryCode);
  // Les drapeaux sont muets pour VoiceOver : la route parlée nomme les pays.
  const routeLabel = [
    countryName(trip.fromCountryCode, locale),
    trip.fromCity,
    '→',
    countryName(trip.toCountryCode, locale),
    trip.toCity,
  ]
    .filter(Boolean)
    .join(' ');

  // D123 — `trip.currency` est un CODE ISO 4217, pas un symbole : il était
  // écrit tel quel à côté du nombre (« 24.85 EUR » si l'API en renvoie un) et
  // se repliait sur le caractère « € ». C'est `Intl` qui place le symbole, et
  // sa place change avec la langue.
  const currency = trip.currency ?? undefined;
  // La constante intermédiaire porte le narrowing pour TS.
  const perKgPrice = trip.pricePerKg != null && trip.pricePerKg > 0 ? trip.pricePerKg : null;
  const duration =
    typeof trip.durationMinutes === 'number' ? formatDuration(trip.durationMinutes) : null;
  // « 3,50 €/kg » n'est PAS ce que l'Expéditeur paie : sous le plancher de
  // transport (8 €, D32) et avec le plancher de commission (3 €, D16), un
  // colis de 2 kg coûte 11 € — le kilo ne devient vrai qu'au-delà de 2,29 kg.
  // La fiche trajet montrait déjà l'exemple honnête ; la carte annonçait un
  // prix sous-évalué de 57 %, et l'écart se découvrait juste avant de
  // réserver. MÊME miroir que la fiche, projection INDICATIVE : le prix réel
  // reste calculé et figé par le serveur (snapshot D17).
  const exampleKg = PRICING_EXAMPLE_PARAMS.exampleWeightKg;
  /**
   * D99 3A/3C — ce que l'envoi COÛTE, et pour quel colis.
   *
   * Le serveur l'envoie désormais (`totalForWeight`, calculé pour `estimateKg`
   * ou pour le poids choisi) : c'est LUI qui fait foi, parce qu'il est le seul
   * à connaître les paramètres de plateforme. La projection locale reste un
   * repli — serveur plus ancien, ou trajet sans moteur au kilo.
   */
  /* D100 2A — la mention nomme le poids FACTURÉ. Sous le plancher (D81) le
     montant ne bouge plus : annoncer « pour 2 kg » à côté du prix de 2,3 kg
     décrivait faussement ce que l'Expéditeur paie, et sur ce front la carte
     est la SEULE à parler du poids (la feuille de filtres n'en porte pas). */
  /**
   * D99 bis — **« ESTIMATION » N'EST VRAI QUE TANT QUE LE POIDS EST SUPPOSÉ.**
   * Le site tient cette règle depuis D99 bis (« estimation pour {kg} kg » quand
   * le poids est assumé, « pour ton colis de {kg} kg » une fois choisi) ; le
   * téléphone, lui, disait « Estimation » dans les DEUX cas, alors qu'il sait
   * parfaitement distinguer — `trip.weightKg` est présent ou non. *Une règle
   * tenue par un seul front n'est pas une règle, c'est une coïncidence.*
   */
  const poidsChoisi = typeof poidsChoisiKg === 'number';
  // Le NOMBRE vient du DTO : c'est le poids réellement facturé par le serveur.
  const poidsAffiche = billedKg(
    typeof trip.weightKg === 'number' ? trip.weightKg : exampleKg
  );
  const totalCents =
    typeof trip.totalForWeight === 'number'
      ? Math.round(trip.totalForWeight * 100)
      : perKgPrice !== null
        ? estimateShipperTotalCents(Math.round(perKgPrice * 100), exampleKg).totalCents
        : null;
  const showRemainingAlert = typeof trip.remainingSlots === 'number' && trip.remainingSlots <= 3;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}>
      <ThemedView type="backgroundElement" style={styles.card}>
        {/* ── En-tête : transport + date + alerte + cœur ──
            D99 4A — plus de bandeau ni de trait : la carte est UN objet, et les
            groupes se lisent par la proximité. Même geste que sur le site, le
            même jour : laisser le natif en trois bandes aurait recréé la dérive
            que ce dépôt paie à répétition. */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={[styles.modeChip, { backgroundColor: theme.backgroundSelected }]}>
              <Ionicons name={transportIcon(trip.transportMode)} size={12} color={theme.text} />
              <ThemedText type="small" style={styles.modeLabel}>
                {t(`card.mode.${trip.transportMode}`)}
              </ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.date}>
              {trip.travelDate}
            </ThemedText>
          </View>
          <View style={styles.headerRight}>
            {showRemainingAlert && (
              <View style={[styles.alertPill, { backgroundColor: accents.alertBg }]}>
                <Ionicons name="alert-circle" size={9} color={accents.alertText} />
                <ThemedText style={[styles.alertText, { color: accents.alertText }]}>
                  {t('card.remainingSlots', { count: trip.remainingSlots ?? 0 })}
                </ThemedText>
              </View>
            )}
            <Pressable
              onPress={toggleFavorite}
              hitSlop={Spacing.one}
              accessibilityRole="button"
              accessibilityState={{ selected: favorite }}
              accessibilityLabel={favorite ? t('card.favoriteRemove') : t('card.favoriteAdd')}
              style={({ pressed }) => [
                styles.heart,
                { backgroundColor: accents.heartBg, borderColor: accents.heartRing },
                pressed && styles.pressed,
              ]}>
              <Ionicons
                name={favorite ? 'heart' : 'heart-outline'}
                size={16}
                color={favorite ? Brand.mango : accents.heartIcon}
              />
            </Pressable>
          </View>
        </View>

        {/* ── Corps : route en pleine largeur + prix à droite ── */}
        <View style={styles.body}>
          <View style={styles.routeBlock}>
            <ThemedText style={styles.route} accessibilityLabel={routeLabel}>
              {fromFlag !== null && <ThemedText style={styles.flag}>{fromFlag} </ThemedText>}
              {trip.fromCity}
              <ThemedText style={[styles.route, { color: Brand.mango }]}> → </ThemedText>
              {toFlag !== null && <ThemedText style={styles.flag}>{toFlag} </ThemedText>}
              {trip.toCity}
            </ThemedText>
            {/* Les horaires d'abord, la QUALIFICATION du trajet ensuite :
                « 17:00 → 18:15 · 1 h 15 · Direct » sur une seule ligne, c'est
                trois informations de nature différente collées par des points
                médians — l'œil ne sait plus où s'arrêter (retour du 16/10).
                Deux lignes, deux questions : « quand ? » puis « combien de
                temps, et direct ? » */}
            <ThemedText style={[styles.meta, { color: theme.textSecondary }]}>
              {trip.departureTime}
              {trip.arrivalTime != null && (
                <>
                  {' → '}
                  {trip.arrivalTime}
                  {trip.nextDay === true && (
                    <ThemedText style={[styles.plusOne, { color: accents.plusOne }]}>
                      {' '}
                      +1
                    </ThemedText>
                  )}
                </>
              )}
            </ThemedText>
            <ThemedText style={[styles.metaSecond, { color: theme.textSecondary }]}>
              {duration !== null ? `${duration} · ` : ''}
              {trip.stopovers && trip.stopovers > 0
                ? t('card.stopovers', { count: trip.stopovers })
                : t('card.direct')}
            </ThemedText>
          </View>

          {/* Prix — PER_KG (D13) ou legacy « dès ». Seul élément en 18. */}
          <View style={styles.priceBlock}>
            {perKgPrice !== null ? (
              <>
                {/* D99 3A — DEUX lignes : ce que ça coûte, et pour quoi. Le
                    prix au kilo quitte la carte — il ne servait qu'à comparer,
                    or toutes les cartes affichent le total pour le MÊME colis,
                    donc les totaux se comparent directement ; il reste sur la
                    fiche du trajet. La place restante ne se dit que lorsqu'elle
                    CONTRAINT : un signal de rareté toujours présent n'en est
                    pas un, et « kg » voulait dire trois choses dans la même
                    colonne (le colis, un prix unitaire, la place du trajet). */}
                <ThemedText style={styles.price}>
                  {totalCents !== null
                    ? formatMoneyFromCents(totalCents, intlTagFor(locale), currency)
                    : formatMoney(perKgPrice, intlTagFor(locale), currency)}
                </ThemedText>
                {totalCents !== null && (
                  <ThemedText style={[styles.example, { color: theme.textSecondary }]}>
                    {t(poidsChoisi ? 'card.totalForMyWeight' : 'card.totalForWeight', {
                      kg: poidsAffiche,
                    })}
                  </ThemedText>
                )}
                {trip.remainingKg != null && trip.remainingKg <= LOW_CAPACITY_KG && (
                  <ThemedText style={[styles.remainingKg, { color: theme.tint }]}>
                    {t('card.remainingKg', { kg: trip.remainingKg })}
                  </ThemedText>
                )}
              </>
            ) : (
              <>
                <ThemedText style={[styles.fromLabel, { color: theme.textSecondary }]}>
                  {t('card.fromPrice')}
                </ThemedText>
                <ThemedText style={styles.price}>
                  {formatMoney(trip.minPrice, intlTagFor(locale), currency)}
                </ThemedText>
              </>
            )}
          </View>
        </View>

        {/* ── Pied : Voyageur + vues + chevron ── */}
        <View style={styles.footer}>
          <TravelerAvatar trip={trip} dark={dark} />
          <ThemedText style={styles.travelerName} numberOfLines={1}>
            {trip.travelerFirstName}
            {trip.travelerLastName ? ` ${trip.travelerLastName.charAt(0)}.` : ''}
            {/* D100 3A — le séparateur ne s'affiche que s'il SÉPARE. Il était
                rendu sans condition, la note seulement si elle existait : un
                Voyageur sans note portait « Thomas N. · » suivi de rien (les
                trois cartes de la capture du 14/11). */}
            {typeof trip.rating === 'number' ? (
              <>
                <ThemedText style={[styles.travelerMeta, { color: theme.textSecondary }]}> · </ThemedText>
                <ThemedText style={[styles.travelerMeta, { color: Brand.mango }]}>★</ThemedText>
                <ThemedText style={[styles.travelerMeta, { color: theme.textSecondary }]}>
                  {' '}
                  {formatRating(trip.rating, intlTagFor(locale))}
                  {typeof trip.reviewCount === 'number' ? ` (${trip.reviewCount})` : ''}
                </ThemedText>
              </>
            ) : null}
          </ThemedText>

          <View style={styles.footerRight}>
            {/* D5 / C-PR6 — pastille « n vues », « Populaire » à partir de 20. */}
            {showsViews(trip.viewsCount) && (
              <View
                style={[
                  styles.viewsPill,
                  { backgroundColor: isPopular(trip.viewsCount) ? accents.popularBg : accents.viewsBg },
                ]}>
                <Ionicons
                  name="eye-outline"
                  size={10}
                  color={isPopular(trip.viewsCount) ? accents.popularText : accents.viewsText}
                />
                <ThemedText
                  style={[
                    styles.viewsText,
                    { color: isPopular(trip.viewsCount) ? accents.popularText : accents.viewsText },
                  ]}>
                  {isPopular(trip.viewsCount) ? t('card.popular') : trip.viewsCount}
                </ThemedText>
              </View>
            )}
            <Ionicons name="chevron-forward" size={14} color={theme.textSecondary} />
          </View>
        </View>
      </ThemedView>
    </Pressable>
  );
}

/** Avatar : photo, sinon initiales sur fond orange ; anneau mangue plein pour
 *  un superTripper (le dégradé conique du web n'existe pas en natif sans lib). */
function TravelerAvatar({ trip, dark }: { trip: TripSearchResult; dark: boolean }) {
  const accents = dark ? Accents.dark : Accents.light;
  const avatar = trip.travelerAvatarUrl ? (
    <Image source={{ uri: trip.travelerAvatarUrl }} style={styles.avatar} />
  ) : (
    <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: accents.avatarBg }]}>
      <ThemedText style={[styles.avatarInitials, { color: accents.avatarText }]}>
        {getInitials(trip.travelerFirstName ?? '', trip.travelerLastName?.charAt(0) ?? '')}
      </ThemedText>
    </View>
  );
  if (trip.superTripper !== true) return avatar;
  return <View style={styles.superRing}>{avatar}</View>;
}

// ── Aides ────────────────────────────────────────────────────────────────

function transportIcon(mode: TripSearchResult['transportMode']) {
  if (mode === 'plane') return 'airplane-outline' as const;
  if (mode === 'train') return 'train-outline' as const;
  return 'car-outline' as const;
}

/** Code ISO 3166-1 alpha-2 → drapeau émoji (indicateurs régionaux). */

/** « 7 h », « 9 h 35 » — même forme que la carte web (formatDuration). */
function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h} h`;
  return `${h} h ${String(m).padStart(2, '0')}`;
}

/** Accents hors jetons de thème — mêmes valeurs que la maquette validée
 *  (slate / red / orange Tailwind, mangue #FF9900). */
const Accents = {
  light: {
    alertBg: '#FEF2F2',
    alertText: REFUS.clair,
    plusOne: MANGO.encreSurFondClair,
    avatarBg: MANGO.fondClair,
    avatarText: MANGO.encreSurFondClair,
    popularBg: MANGO.fondClair,
    popularText: MANGO.encreSurFondClair,
    viewsBg: '#E8EAEE',
    viewsText: '#475569',
    heartBg: 'rgba(255,255,255,0.9)',
    heartRing: '#E2E8F0',
    heartIcon: '#475569',
    footerBg: 'rgba(248,250,252,0.4)',
  },
  dark: {
    alertBg: 'rgba(69,10,10,0.4)',
    // D208 — c'était `#F87171`, un SECOND rouge sombre pour le même sens.
    // Les deux encres de refus viennent maintenant du même endroit.
    alertText: REFUS.sombre,
    plusOne: MANGO.surSombre,
    // 0,4 d'opacité sur fond de carte sombre donnait un brun éteint où les
    // initiales se devinaient : la pastille doit se détacher de la carte.
    avatarBg: 'rgba(154,52,18,0.85)',
    avatarText: MANGO.surSombre,
    popularBg: 'rgba(255,153,0,0.15)',
    popularText: MANGO.surSombre,
    viewsBg: '#2E3135',
    viewsText: '#CBD5E1',
    // Idem : un contour fin gris sur un cercle plus sombre que la carte,
    // c'est un geste qu'on ne voit pas. Le cercle s'éclaircit, l'anneau et
    // le trait montent d'un cran.
    heartBg: 'rgba(51,65,85,0.9)',
    heartRing: '#64748B',
    heartIcon: '#E2E8F0',
    footerBg: 'rgba(2,6,23,0.35)',
  },
} as const;

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.three,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: 14,
    paddingTop: Spacing.two,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 1,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  modeLabel: {
    fontSize: 12,
  },
  date: {
    fontSize: 12,
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  alertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  alertText: {
    fontSize: 11,
    lineHeight: 15,
  },
  heart: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  routeBlock: {
    flex: 1,
    minWidth: 0,
  },
  route: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: Font.semibold,
    letterSpacing: -0.2,
  },
  flag: {
    fontSize: 14,
    lineHeight: 21,
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  metaSecond: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 1,
  },
  plusOne: {
    fontSize: 10,
    lineHeight: 18,
    fontFamily: Font.semibold,
  },
  priceBlock: {
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  fromLabel: {
    fontSize: 11,
    lineHeight: 15,
  },
  // Le prix et la route portaient deux foyers concurrents sur la même ligne
  // (18/700 contre 16/600) : c'est la ROUTE qui décide, le prix la qualifie.
  // Même corps, plus de graisse — il reste le premier chiffre lu.
  price: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: Font.bold,
  },
  example: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: Font.medium,
  },
  priceUnit: {
    fontSize: 11,
    fontFamily: Font.medium,
  },
  remainingKg: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: Font.medium,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: 14,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  travelerName: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: Font.semibold,
  },
  travelerMeta: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: Font.medium,
  },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 10,
    lineHeight: 13,
    fontFamily: Font.semibold,
  },
  superRing: {
    padding: 1.5,
    borderRadius: 15,
    backgroundColor: Brand.mango,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  viewsText: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: Font.semibold,
  },
  pressed: {
    opacity: 0.7,
  },
});
