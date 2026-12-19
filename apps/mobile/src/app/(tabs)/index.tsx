/**
 * (tabs)/index.tsx — Rechercher, l'onglet d'ATTERRISSAGE (lot recherche-first).
 * =============================================================================
 * L'app est recherche-first (la référence l'a validé dix ans) : l'onglet
 * Accueil a disparu, la croix de l'écran de bienvenue et la connexion
 * atterrissent ICI. L'écran n'ÉDITE plus la recherche lui-même : il porte
 * la pilule récap (route · date) et les résultats ; tout l'ajustement vit
 * dans l'éditeur `/search/*` — la feuille « Modifier la recherche », puis
 * une page pleine par champ (réf. captures 13/10 21h22-21h23). Il reste
 * seul maître de l'appel serveur : la feuille lève un signal
 * (`requestSearch()`), l'écran lance la recherche avec ses pastilles, son
 * tri et sa pagination. En mode résultats, la pilule et les
 * pastilles transport RESTENT collées en haut sur un fond flouté (expo-blur :
 * matériau chrome iOS ; Android passe par `BlurTargetView` + `blurMethod`,
 * repli translucide avant Android 12) — la liste défile dessous, jusque sous
 * la barre de statut (motif iOS/Airbnb). Au repos, les corridors réels
 * (« En ce moment ») rendent l'écran vivant : un toucher remplit les champs
 * et lance la recherche — même écran, zéro navigation. Le serveur décide de
 * tout (RG-MOB-13/14) : filtres, tri, textes localisés, comptage.
 */
import { Ionicons } from '@expo/vector-icons';
import { BlurTargetView, BlurView } from 'expo-blur';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Animated,
  Dimensions,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ViewInstance,
} from 'react-native';
import Reanimated from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { avecOpacite, MANGUE } from '@/lib/couleurs';
import { HeaderActions } from '@/components/header-actions';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TripResultCard } from '@/components/trip-result-card';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { RangeeDeChoix } from '@/components/ui/rangee-de-choix';
import { Brand, MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { shouldRefetchForLocale } from '@/lib/locale-refetch';
import { MANGO } from '@/lib/charte-de-couleurs';
import { EMPTY_FACET_OPACITY, isEmptyFacet } from '@/lib/search-facets';
import {
  BILLING_FLOOR_KG,
  PRICING_EXAMPLE_PARAMS as PARAMS_EXEMPLE,
} from '@/lib/pricing-example';
import {
  HAUTEUR_DE_PASTILLE,
  MARGE_TACTILE_DE_PASTILLE,
  SEARCH_FAMILIES,
  TRUST_FILTERS,
  type SearchFamily,
  type TrustFilter,
} from '@/lib/search-filters';
import {
  PARCEL_PRESETS_KG,
  canStepParcelKg,
  formatParcelKg,
  stepParcelKg,
} from '@/lib/parcel-weight';
import { dateBounds, summaryLabel, type SearchDate } from '@/lib/search-date';
import { cityLabel } from '@/lib/trip-format';
import { getSearchDraft, setSearchDraft, subscribeSearchDraft } from '@/lib/search-draft';
import { ApiError } from '@/lib/api/client';
import {
  getSearchFacets,
  searchTrips,
  type SearchFacets,
  type SearchPage,
  type SearchParams,
  type SearchSort,
  type SearchTransportFilter,
  type TripSearchResult,
} from '@/lib/api/search.api';
import { filtresDeLIntention, readLastSearch, rememberLastSearch, shouldReplayLastSearch } from '@/lib/last-search';
import { consumeBrowseOnLanding } from '@/lib/welcome-state';
import { BottomSheet, RNHostView } from '@expo/ui';
import { intlTagFor } from '@/lib/number-format';

const PAGE_SIZE = 20;

/** Même dérivation que l'accueil web (échantillon publié, agrégé à l'affichage). */
const MAX_CORRIDORS = 6;
const CORRIDORS_SAMPLE = 50;

type Corridor = { fromCity: string; toCity: string; count: number };

function deriveCorridors(trips: TripSearchResult[]): Corridor[] {
  const byKey = new Map<string, Corridor>();
  for (const trip of trips) {
    const key = `${trip.fromCity}→${trip.toCity}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      byKey.set(key, { fromCity: trip.fromCity, toCity: trip.toCity, count: 1 });
    }
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count).slice(0, MAX_CORRIDORS);
}

/** Le jour choisi, en bornes serveur : du minuit local au minuit suivant. */
type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string; correlationId: string | null }
  | {
      kind: 'results';
      page: SearchPage;
      loadingMore: boolean;
      /** Une pastille ou un tri qu'on rejoue : la liste RESTE montée et
       *  se fond, au lieu de démonter l'écran pour un spinner nu. */
      refreshing: boolean;
    };

/** Les quatre pastilles transport, dans l'ordre du web (TransportModeTabs). */
// Les pastilles ne portent plus d'icône de transport : le MOT la dit déjà
// (« Avion », « Train », « Voiture »), et l'icône coûtait ~19 pt par pastille.
// C'est ce qui faisait déborder la rangée et COUPER un mot au ras du bouton
// « Filtres » (capture du 16/10 23h51 : « Tr »). Les icônes restent sur la
// carte de résultat et la fiche, où elles ne sont pas redondantes.
const TRANSPORT_TABS: SearchTransportFilter[] = ['all', 'plane', 'train', 'car'];

// D100 1B — le défaut du serveur en tête, enfin nommé.
const SORT_OPTIONS: SearchSort[] = ['relevance', 'earliest', 'lowestPrice', 'bestRated'];

/**
 * D237 — LES DEUX DÉFAUTS PORTENT UN NOM, et c'est la correction structurelle
 * du lot. Le littéral était écrit à TROIS endroits — l'état de départ, la
 * comparaison « des filtres sont actifs », et la recherche large — et c'est
 * ainsi que le site a gardé pendant trois semaines `sort !== 'earliest'`
 * (régression D101) : le défaut avait changé, pas sa copie.
 *
 * *Un défaut recopié n'est pas un défaut : c'est trois défauts qui vont
 * diverger.*
 */
const TRI_PAR_DEFAUT: SearchSort = 'relevance';
const MODE_PAR_DEFAUT: SearchTransportFilter = 'all';
/** D102 — aucun signal de confiance exigé : l'état de départ, et le défaut de
 *  `paramsFor`. Figé hors du composant pour ne pas se recréer à chaque rendu. */
const TRUST_NONE: Record<TrustFilter, boolean> = {
  superTripper: false,
  profileVerified: false,
  instantBooking: false,
  verifiedTicket: false,
};

export default function SearchScreen() {
  const t = useTranslations('search');
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const locale = useLocale() as SupportedLocale;
  // D101 5A — la mise en forme d'un nombre suit la LANGUE, jamais un pays
  // écrit en dur (le site affichait « 1,5 kg » jusque dans son interface
  // anglaise). Même règle que le prix depuis D99 1A.
  const localeTag = intlTagFor(locale);
  /** Le colis SUPPOSÉ, tant que l'Expéditeur n'a rien choisi. */
  const exempleKg = PARAMS_EXEMPLE.exampleWeightKg;
  // Départ, destination et date se choisissent dans des PAGES poussées
  // (`/search/city`, `/search/date`) : une page ne retourne pas de valeur,
  // elle écrit dans le brouillon partagé et cet écran s'y abonne.
  const draft = useSyncExternalStore(subscribeSearchDraft, getSearchDraft, getSearchDraft);
  const { from, to, date } = draft;
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  // Pastille transport active + tri (serveur) — persistent d'une recherche à l'autre.
  const [mode, setMode] = useState<SearchTransportFilter>(MODE_PAR_DEFAUT);
  const [sort, setSort] = useState<SearchSort>(TRI_PAR_DEFAUT);
  /**
   * D101 1A — le colis de l'Expéditeur. `null` = « rien de choisi » : la
   * recherche n'envoie alors que `estimateKg`, qui enrichit sans FILTRER, et
   * « Tous les trajets disponibles » ne retire aucun trajet. Dès qu'un poids
   * est posé, il filtre sur la capacité — et la carte cesse de supposer.
   */
  const [weightKg, setWeightKg] = useState<number | null>(null);
  /**
   * D102 1B — les quatre signaux de confiance et les familles de colis. Le
   * serveur servait déjà leurs compteurs (`/facets`) ; cet écran les jetait.
   */
  const [trust, setTrust] = useState<Record<TrustFilter, boolean>>({
    superTripper: false,
    profileVerified: false,
    instantBooking: false,
    verifiedTicket: false,
  });
  const [families, setFamilies] = useState<readonly SearchFamily[]>([]);
  // Comptes par transport (facettes serveur) : rafraîchis sur les recherches
  // STRUCTURANTES (villes/date), jamais au toucher d'une pastille.
  const [facets, setFacets] = useState<SearchFacets | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // null tant que rien de vrai à montrer (chargement, panne, zéro trajet).
  const [corridors, setCorridors] = useState<Corridor[] | null>(null);
  // En-tête collant flouté (mode liste) : hauteur mesurée pour dégager le
  // haut de la liste, encoche gérée à la main (le SafeAreaView ne pousse
  // plus le haut — la liste doit passer SOUS la barre de statut).
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(0);
  // La cible Android du flou (iOS floute nativement ce qui passe dessous).
  const blurTargetRef = useRef<ViewInstance | null>(null);

  useEffect(() => {
    let cancelled = false;
    searchTrips({ limit: CORRIDORS_SAMPLE })
      .then((page) => {
        if (cancelled) return;
        const derived = deriveCorridors(page.trips);
        setCorridors(derived.length > 0 ? derived : null);
      })
      .catch(() => {
        // API en panne : la section s'efface, l'écran ne casse pas.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * D101 — la signature passe en ARGUMENT NOMMÉ. Elle prenait cinq positions
   * et le poids en aurait fait une sixième : deux `string` puis trois valeurs
   * dont deux unions de chaînes, appelées depuis six endroits — une inversion
   * y serait passée sans bruit, ce qui est exactement le défaut que D100
   * vient de corriger ailleurs. Un champ absent de l'objet garde son défaut,
   * là où une position oubliée décalait tout le reste.
   */
  const paramsFor = useCallback(
    ({
      from: nextFrom = '',
      to: nextTo = '',
      date: nextDate = null,
      mode: nextMode,
      sort: nextSort,
      weightKg: nextWeightKg = null,
      trust: nextTrust = TRUST_NONE,
      families: nextFamilies = [],
    }: {
      from?: string;
      to?: string;
      date?: SearchDate | null;
      mode: SearchTransportFilter;
      sort: SearchSort;
      weightKg?: number | null;
      trust?: Record<TrustFilter, boolean>;
      families?: readonly SearchFamily[];
    }): SearchParams => ({
      from: nextFrom.trim() || undefined,
      to: nextTo.trim() || undefined,
      ...(nextDate !== null ? dateBounds(nextDate) : {}),
      mode: nextMode,
      sort: nextSort,
      weightKg: nextWeightKg,
      ...nextTrust,
      families: nextFamilies,
      limit: PAGE_SIZE,
    }),
    []
  );

  // ── Le filtrage ne doit pas se SENTIR ──────────────────────────────
  // Trois gestes, tous en `useNativeDriver` (le moteur déjà éprouvé ici,
  // cf. les points pulsés A209) : la liste se fond au lieu de disparaître,
  // une barre balaie sous les pastilles pour dire « ça travaille », et la
  // liste remonte en haut PENDANT qu'elle est estompée — donc sans saut
  // visible. Reanimated est installé mais jamais importé dans l'app : on
  // n'inaugure pas un moteur non éprouvé pour un fondu.
  const listRef = useRef<FlatList<TripSearchResult>>(null);
  // D88 — c'est le DÉFILEMENT de cette liste qui escamote la barre
  // d'onglets. Le gestionnaire est un worklet : il écrit une valeur
  // partagée sur le fil d'interface, l'écran ne se rend jamais pour ça.
  const pendingScrollTop = useRef(false);
  const listOpacity = useRef(new Animated.Value(1)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const sweepWidth = useMemo(() => Dimensions.get('window').width, []);
  const refreshing = state.kind === 'results' && state.refreshing;

  useEffect(() => {
    Animated.timing(listOpacity, {
      toValue: refreshing ? 0.32 : 1,
      // Sortie franche, retour plus doux : l'arrivée des résultats se
      // remarque, leur départ non.
      duration: refreshing ? 120 : 260,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [refreshing, listOpacity]);

  useEffect(() => {
    if (!refreshing) return;
    sweep.setValue(0);
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 850,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [refreshing, sweep]);

  // Nouveaux résultats après un re-filtrage : on remonte en haut tant que la
  // liste est estompée — le saut est invisible.
  useEffect(() => {
    if (state.kind !== 'results' || state.refreshing || !pendingScrollTop.current) return;
    pendingScrollTop.current = false;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [state]);

  const runSearchWith = useCallback(
    async (params: SearchParams, refreshFacets: boolean, keepResults = false) => {
      // D106 — on retient l'INTENTION de chaque recherche lancée. Pas les
      // résultats : ils seraient périmés, et le serveur est le seul à savoir
      // ce qui est encore publié. Ce qu'on garde, c'est ce qu'on avait
      // demandé — l'écran le rejoue au remontage, le serveur répond à jour.
      rememberLastSearch({
        from: params.from,
        to: params.to,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        mode: params.mode ?? 'all',
        sort: params.sort ?? 'relevance',
        weightKg: params.weightKg,
        superTripper: params.superTripper,
        profileVerified: params.profileVerified,
        instantBooking: params.instantBooking,
        verifiedTicket: params.verifiedTicket,
        families: params.families,
      });
      // Changer de pastille n'est pas une nouvelle recherche : la liste reste
      // à l'écran et se fond pendant l'aller-retour. Repasser par `loading`
      // démontait l'en-tête collant ET la liste — le clignotement du 11/10.
      if (keepResults) {
        setState((prev) =>
          prev.kind === 'results' ? { ...prev, refreshing: true } : { kind: 'loading' }
        );
        pendingScrollTop.current = true;
      } else {
        setState({ kind: 'loading' });
      }
      if (refreshFacets) {
        // Fire-and-forget : en panne, on garde les derniers comptes plutôt
        // que de casser la recherche (miroir de useSearchFacets).
        getSearchFacets({
          from: params.from,
          to: params.to,
          dateFrom: params.dateFrom,
          dateTo: params.dateTo,
        })
          .then(setFacets)
          .catch(() => {});
      }
      try {
        const page = await searchTrips(params);
        setState({ kind: 'results', page, loadingMore: false, refreshing: false });
      } catch (err) {
        setState({
          kind: 'error',
          message: err instanceof ApiError ? err.message : t('error.network'),
          correlationId: err instanceof ApiError ? err.correlationId : null,
        });
      }
    },
    [t]
  );

  /**
   * **LES COMPTEURS SE RAFRAÎCHISSENT AU FOCUS** (défaut trouvé en recette sur iPhone le
   * 03/12 : « j'ai ajouté un voyage voiture mais le décompte Voiture est toujours à 0 »).
   *
   * **Le serveur avait raison** — mesuré : `modeCount.car = 1`, le trajet était bien
   * PUBLISHED en base. Les compteurs vivaient dans un `useState` local alimenté par les
   * seules recherches STRUCTURANTES : publier un trajet n'en est pas une, et cet onglet
   * reste monté. On voyait donc la valeur d'avant.
   *
   * **On ne rafraîchit QUE les facettes, jamais la liste** : relancer la recherche ici
   * rouvrirait le clignotement du 11/10 que `keepResults` a fermé (D106 — *ne rejouer que
   * sur un écran au repos*). Des compteurs sont des nombres ; une liste est un écran.
   *
   * Et l'appel est en « tire et oublie » : en panne, on garde les derniers comptes plutôt
   * que de casser l'écran — même règle que la recherche structurante au-dessus.
   */
  useFocusEffect(
    useCallback(() => {
      // Les bornes passent par `dateBounds`, comme la recherche : deux façons de dériver
      // une date depuis le même état finiraient par diverger (leçon D110).
      const bornes = date !== null ? dateBounds(date) : null;
      getSearchFacets({
        from: from.trim() || undefined,
        to: to.trim() || undefined,
        dateFrom: bornes?.dateFrom,
        dateTo: bornes?.dateTo,
      })
        .then(setFacets)
        .catch(() => {});
    }, [from, to, date])
  );

  const runSearch = useCallback(
    () => runSearchWith(paramsFor({ from, to, date, mode, sort, weightKg, trust, families }), true),
    // D147 — `weightKg`, `trust` et `families` etaient LUS et non DECLARES : l'action
    // « Rechercher » envoyait les filtres d'avant. Troisieme des six sites.
    [runSearchWith, paramsFor, from, to, date, mode, sort, weightKg, trust, families]
  );

  // « Rechercher » dans la feuille : elle ne connaît pas cet écran, elle
  // incrémente un compteur dans le brouillon. On sert chaque valeur UNE fois
  // — la référence évite de redéclencher la recherche à chaque rendu de la
  // fonction `runSearch` (dont l'identité change à chaque frappe du draft).
  const runSearchRef = useRef(runSearch);
  runSearchRef.current = runSearch;
  const servedNonce = useRef(draft.submitNonce);
  useEffect(() => {
    if (draft.submitNonce === servedNonce.current) return;
    servedNonce.current = draft.submitNonce;
    void runSearchRef.current();
  }, [draft.submitNonce]);

  /**
   * La langue a changé (connexion, déconnexion, réglage) → on REDEMANDE la
   * page. La règle, le défaut d'origine et le piège qu'elle évite sont dans
   * `lib/locale-refetch.ts` ; ici on ne tient que la mémoire de la langue
   * servie, initialisée à celle du MONTAGE pour qu'une ouverture d'écran ne
   * coûte jamais un aller-retour de plus.
   */
  const servedLocale = useRef(locale);
  useEffect(() => {
    const refetch = shouldRefetchForLocale({
      served: servedLocale.current,
      current: locale,
      state: state.kind === 'idle' ? 'idle' : state.kind === 'results' ? 'served' : 'pending',
    });
    servedLocale.current = locale;
    if (refetch) void runSearchRef.current();
  }, [locale, state.kind]);

  /**
   * **SIX RAPPELS LISAIENT `trust`, `families` OU `weightKg` SANS LES DÉCLARER.**
   * Défaut trouvé le 01/12/2026 en cherchant pourquoi « les filtres ne
   * fonctionnent pas » sur un iPhone réel. Il était **préexistant** : ni le
   * SDK 58 ni D143 n'y sont pour rien, c'est le premier essai sur un appareil
   * réel qui l'a révélé.
   *
   * Conséquence exacte : poser une famille ou un signal de confiance, **puis**
   * changer le tri, le transport ou le poids renvoyait au serveur les ANCIENNES
   * valeurs — la fermeture gardait celles d'avant. Le filtre posé disparaissait
   * à la première action suivante, sans que rien ne le signale, et l'écran
   * continuait d'afficher la pastille comme active. Et pour `loadMore`, le plus
   * grave : faire défiler pour charger la page suivante renvoyait les filtres
   * d'avant, donc la page 2 pouvait contenir des trajets que les filtres
   * excluaient — **un résultat faux, pas seulement un filtre perdu.**
   *
   * *Une dépendance lue dans le corps et absente du tableau est une valeur gelée
   * au premier rendu* — et `toggleTrust` / `toggleFamily`, dix lignes plus bas,
   * les déclaraient correctement depuis D102 : les deux moitiés du même écran ne
   * suivaient pas la même règle. **Lire les lignes voisines ensemble : toute
   * différence est soit une décision, soit un bogue** (A224 lot 4).
   *
   * **ET LE COMPTE EST SIX, PAS TROIS.** La lecture à l'œil en avait trouvé
   * trois (`pickMode`, `pickSort`, `pickWeight`) ; le balayage a trouvé
   * `runSearch`, `openCorridor` et `loadMore`. *Quand on dit « c'est cassé », on
   * ne corrige pas l'écran montré : on COMPTE les autres* (D105).
   *
   * Aucun linter n'existe dans ce dépôt (`linter: none`), donc `exhaustive-deps`
   * ne l'aurait pas vu. C'est `filtres-qui-tiennent.spec.ts` qui le tient
   * désormais, en comparant ce que chaque `paramsFor` LIT à ce que son tableau
   * DÉCLARE.
   */
  // Une pastille = la MÊME recherche, filtrée par transport côté serveur.
  const pickMode = useCallback(
    (next: SearchTransportFilter) => {
      if (next === mode) return;
      setMode(next);
      void runSearchWith(paramsFor({ from, to, date, mode: next, sort, weightKg, trust, families }), false, true);
    },
    [mode, runSearchWith, paramsFor, from, to, date, sort, weightKg, trust, families]
  );

  const pickSort = useCallback(
    (next: SearchSort) => {
      setFiltersOpen(false);
      if (next === sort) return;
      setSort(next);
      void runSearchWith(paramsFor({ from, to, date, mode, sort: next, weightKg, trust, families }), false, true);
    },
    [sort, runSearchWith, paramsFor, from, to, date, mode, weightKg, trust, families]
  );

  /**
   * D101 — poser un poids RELANCE la recherche : il filtre sur la capacité et
   * change tous les totaux affichés. La feuille reste ouverte, contrairement
   * au tri : on règle un colis par petits pas, et chaque pas doit se voir.
   */
  const pickWeight = useCallback(
    (next: number | null) => {
      if (next === weightKg) return;
      setWeightKg(next);
      void runSearchWith(paramsFor({ from, to, date, mode, sort, weightKg: next, trust, families }), false, true);
    },
    [weightKg, runSearchWith, paramsFor, from, to, date, mode, sort, trust, families]
  );

  /**
   * D102 — basculer un signal de confiance ou une famille relance la
   * recherche ET recompte les facettes : les deux FILTRENT, donc « combien de
   * trajets en train » change avec eux. La feuille reste ouverte — on pose
   * plusieurs filtres d'affilée, et chacun doit se voir.
   */
  const toggleTrust = useCallback(
    (cle: TrustFilter) => {
      const suivant = { ...trust, [cle]: !trust[cle] };
      setTrust(suivant);
      void runSearchWith(
        paramsFor({ from, to, date, mode, sort, weightKg, trust: suivant, families }),
        false,
        true
      );
    },
    [trust, runSearchWith, paramsFor, from, to, date, mode, sort, weightKg, families]
  );

  const toggleFamily = useCallback(
    (famille: SearchFamily) => {
      const suivant = families.includes(famille)
        ? families.filter((f) => f !== famille)
        : [...families, famille];
      setFamilies(suivant);
      void runSearchWith(
        paramsFor({ from, to, date, mode, sort, weightKg, trust, families: suivant }),
        false,
        true
      );
    },
    [families, runSearchWith, paramsFor, from, to, date, mode, sort, weightKg, trust]
  );

  // Le X de l'atterrissage → résultats DIRECTS (motif Airbnb, cf.
  // welcome-state) : la recherche large part d'elle-même, la pilule lit
  // « Partout · Toutes les dates ». Une seule fois, à l'arrivée.
  useEffect(() => {
    if (consumeBrowseOnLanding()) {
      void runSearchWith(paramsFor({ mode: 'all', sort: 'relevance' }), true);
      return;
    }
    /**
     * D106 — l'écran a déjà cherché dans cette session, et il revient AU
     * REPOS : on rejoue.
     *
     * Trois mécanismes se combinaient pour perdre les résultats : ils vivent
     * dans un `useState` LOCAL ; la recherche large d'atterrissage part d'un
     * drapeau UNE-FOIS, consommé au premier montage ; et une recherche large
     * ne pose ni ville ni date, donc le brouillon persistant reste vide et ne
     * peut rien rejouer. Au moindre remontage, l'Expéditeur qui avait des
     * résultats lisait « Recherche un trajet… ».
     */
    const memoire = readLastSearch();
    if (shouldReplayLastSearch(memoire, 'idle')) {
      const m = memoire as NonNullable<typeof memoire>;
      /**
       * D237 — ON REPOSE LES CINQ ÉTATS SUR L'ÉCRAN, pas seulement dans la
       * requête. D106 rejouait l'intention vers le serveur et laissait les
       * cinq `useState` à leur valeur de montage : le serveur appliquait
       * « Prix le plus bas » pendant que la feuille affichait « Pertinence »
       * cochée, et le geste suivant renvoyait le tri de l'ÉTAT, donc annulait
       * en silence le tri choisi.
       *
       * *Rejouer une intention sans la REPOSER sur l'écran, c'est fabriquer
       * l'écart que l'on vient de corriger.*
       */
      const filtres = filtresDeLIntention(m, {
        tris: SORT_OPTIONS,
        triParDefaut: TRI_PAR_DEFAUT,
        modes: TRANSPORT_TABS,
        modeParDefaut: MODE_PAR_DEFAUT,
        familles: SEARCH_FAMILIES,
      });
      setMode(filtres.mode);
      setSort(filtres.sort);
      setWeightKg(filtres.weightKg);
      setTrust(filtres.trust);
      setFamilies(filtres.families);
      void runSearchWith(
        paramsFor({
          from: m.from,
          to: m.to,
          mode: filtres.mode,
          sort: filtres.sort,
          weightKg: filtres.weightKg,
          trust: filtres.trust,
          families: filtres.families,
        }),
        true
      );
      return;
    }

    /**
     * D145 — L'ACCUEIL MONTRE L'OFFRE, QUELLE QUE SOIT LA PORTE.
     *
     * Rien à consommer, rien à rejouer : on lance quand même la recherche large.
     * Avant ce lot, seul le bouton « Parcourir les trajets sans compte » de l'écran de
     * bienvenue posait le drapeau — donc un membre CONNECTÉ qui rouvrait l'app
     * atterrissait sur un écran sans un seul trajet, avec pour tout contenu quatre
     * suggestions de corridors. **Plus le membre était fidèle, plus son accueil était
     * vide.** L'intention était pourtant déjà écrite dans `welcome.tsx` (« de vrais
     * trajets, pas un formulaire vide ») : elle vivait juste du mauvais côté d'une
     * condition — la famille de D104.
     *
     * L'ORDRE EST CELUI DE D106 et il compte : un rejeu l'emporte sur la recherche
     * large, sinon on écraserait les résultats que le membre avait déjà.
     */
    void runSearchWith(paramsFor({ mode: 'all', sort: 'relevance' }), true);
    // Au montage uniquement : le drapeau est un geste d'atterrissage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCorridor = useCallback(
    (corridor: Corridor) => {
      setSearchDraft({ from: corridor.fromCity, to: corridor.toCity, date: null });
      void runSearchWith(paramsFor({ from: corridor.fromCity, to: corridor.toCity, mode, sort, weightKg, trust, families }), true);
    },
    // D147 — quatrieme site : une suggestion de corridor perdait les familles et les
    // signaux de confiance deja poses.
    [runSearchWith, paramsFor, mode, sort, weightKg, trust, families]
  );

  const loadMore = useCallback(async () => {
    if (state.kind !== 'results' || state.loadingMore || state.page.nextCursor === null) return;
    setState({ ...state, loadingMore: true });
    try {
      const next = await searchTrips({
        ...paramsFor({ from, to, date, mode, sort, weightKg, trust, families }),
        cursor: state.page.nextCursor,
      });
      setState({
        kind: 'results',
        page: {
          trips: [...state.page.trips, ...next.trips],
          nextCursor: next.nextCursor,
          totalCount: next.totalCount,
        },
        loadingMore: false,
        refreshing: false,
      });
    } catch {
      // La page suivante a échoué : on garde ce qu'on a, le scroll retentera.
      setState({ ...state, loadingMore: false });
    }
    // D147 — CINQUIEME ET SIXIEME SITES, ET LE PLUS GRAVE : faire defiler pour charger
    // la page suivante renvoyait les filtres d'AVANT, donc la page 2 pouvait contenir
    // des trajets que les filtres excluaient — un resultat faux, pas seulement un
    // filtre perdu.
  }, [state, paramsFor, from, to, date, mode, sort, weightKg, trust, families]);

  const hasFrom = from.trim().length > 0;
  const hasTo = to.trim().length > 0;
  // Barre récap : elle décrit un ÉTAT, jamais des libellés de champ. La
  // version précédente empruntait « Départ → Destination » au formulaire —
  // en gras, ça se lisait comme une route CHOISIE, et « Choisis une date »
  // donnait un ORDRE dans un résumé. La recherche large se NOMME, comme
  // A209/A210 l'ont gravé : « Partout · Toutes les dates ».
  // Ville SEULE dans le résumé : l'autocomplétion enregistre « Paris,
  // France » (ce que le serveur attend), illisible dans une pilule.
  const anywhere = t('recap.anywhere');
  const summaryRoute =
    hasFrom || hasTo
      ? `${hasFrom ? cityLabel(from) : anywhere} → ${hasTo ? cityLabel(to) : anywhere}`
      : anywhere;
  // « Cette semaine » plutôt que « 13 – 19 octobre » : un raccourci se nomme
  // par l'intention choisie, pas par ses bornes.
  const summaryDate = summaryLabel(date, locale, {
    any: t('recap.anyDate'),
    flex: {
      thisWeek: t('date.thisWeek'),
      thisMonth: t('date.thisMonth'),
      next3Months: t('date.next3Months'),
    },
  });
  // Titre de la page de résultats : il NOMME la recherche, ou il n'existe
  // pas. Le titre générique (« Tous les trajets disponibles ») a été purgé
  // le 16/10 — la pastille « Tout » et la pilule « Partout » le disaient
  // déjà, et il coûtait une ligne de 24 pt à chaque recherche large.
  const dynamicTitle =
    hasFrom && hasTo
      ? t('title.fromTo', { from: cityLabel(from), to: cityLabel(to) })
      : hasFrom
        ? t('title.fromOnly', { from: cityLabel(from) })
        : hasTo
          ? t('title.toOnly', { to: cityLabel(to) })
          : date !== null
            ? t('title.dateOnly', { date: summaryDate })
            : null;
  const modeCounts = facets?.modeCount ?? { all: 0, plane: 0, train: 0, car: 0 };
  // Le bouton « Filtres » n'a plus de mot pour s'expliquer : il doit donc
  // DIRE quand un filtre est posé — sinon un tri actif devient invisible.
  /**
   * D101 — le point mangue de la pastille. Il lisait `sort !== 'earliest'`,
   * vrai EN PERMANENCE depuis que D100 a fait de `relevance` le défaut : il
   * annonçait un filtre posé sur un écran vierge. Un indicateur toujours
   * allumé n'est pas un indicateur — même règle que la capacité restante
   * (D99 3A) et que le compteur de vues (D100 4A).
   */
  /**
   * D100 6A / D102 4A — une seule source pour la section ET son titre. Les
   * compteurs viennent du serveur (`/facets`) ; un signal jamais vu dans les
   * résultats courants n'a pas à occuper une place dans la feuille.
   */
  const trustVisibles = useMemo(
    () =>
      TRUST_FILTERS.map((cle) => ({
        cle,
        compte:
          facets === null
            ? 0
            : cle === 'superTripper'
              ? facets.superTripperCount
              : cle === 'profileVerified'
                ? facets.profileVerifiedCount
                : cle === 'instantBooking'
                  ? facets.instantBookingCount
                  : facets.verifiedTicketCount,
      })).filter(({ cle, compte }) => compte > 0 || trust[cle]),
    [facets, trust]
  );

  /**
   * **D262 1C — « Réinitialiser » remet à zéro les FILTRES, jamais la
   * recherche.** Ni départ, ni destination, ni date : ceux-là ont leur propre
   * « Tout effacer » dans l'éditeur (`/search/edit`), et les confondre
   * effacerait le trajet qu'on cherche au moment où l'on voulait juste élargir.
   *
   * Les quatre remises à zéro sont celles — exactement — que lit
   * `filtersActive` deux lignes plus bas. *Une règle, deux consommateurs* :
   * c'est l'inverse de D110, où une source de vérité non importée n'était qu'un
   * commentaire. Si un cinquième filtre apparaît, les deux doivent bouger
   * ensemble, et une fiche l'exige.
   */
  const reinitialiserLesFiltres = useCallback(() => {
    setSort(TRI_PAR_DEFAUT);
    setWeightKg(null);
    setTrust({
      superTripper: false,
      profileVerified: false,
      instantBooking: false,
      verifiedTicket: false,
    });
    setFamilies([]);
    void runSearchWith(
      paramsFor({ from, to, date, mode, sort: TRI_PAR_DEFAUT, weightKg: null, trust: {
        superTripper: false,
        profileVerified: false,
        instantBooking: false,
        verifiedTicket: false,
      }, families: [] }),
      false,
      true
    );
    // Les valeurs remises à zéro sont passées EN DUR à `paramsFor` : les
    // `setState` ci-dessus ne sont pas encore visibles dans ce rendu, et lire
    // `sort`/`trust`/`families` ici renverrait l'état d'AVANT — exactement la
    // « valeur gelée » que `filtres-qui-tiennent.spec.ts` traque depuis D143.
  }, [runSearchWith, paramsFor, from, to, date, mode]);

  const filtersActive =
    sort !== TRI_PAR_DEFAUT ||
    weightKg !== null ||
    families.length > 0 ||
    TRUST_FILTERS.some((cle) => trust[cle]);

  // La barre du haut : la pilule récap (elle OUVRE l'éditeur) et la pastille
  // de profil — partagée entre le flux normal et l'en-tête collant du mode
  // liste. L'écran ne contient plus de formulaire : éditer, c'est ouvrir
  // `/search/edit` (réf. capture 13/10 21h22).
  const searchBar = (
    <View style={styles.summaryRow}>
      {/* Les styles vivent SUR le Pressable (pas de ThemedView flex dans un
          parent à hauteur auto : Yoga rendait la pilule vide). */}
      <Pressable
        onPress={() => router.push('/search/edit')}
        accessibilityRole="button"
        accessibilityLabel={t('edit.title')}
        style={({ pressed }) => [
          styles.summary,
          { backgroundColor: theme.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <Ionicons name="search" size={18} color={theme.textSecondary} />
        <View style={styles.summaryTexts}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {summaryRoute}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {summaryDate}
          </ThemedText>
        </View>
      </Pressable>
      <HeaderActions />
    </View>
  );

  // Pastilles transport : collées sous la barre récap, DANS l'en-tête collant
  // et nulle part ailleurs — elles restent le chemin de sortie d'un filtre à
  // zéro résultat. Le mode résultats est le seul à les monter (l'en-tête
  // collant n'existe que là), d'où l'absence de garde sur `state.kind`.
  const transportTabs = (
    <View style={styles.tabsRow}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}>
      {TRANSPORT_TABS.map((key) => {
        const active = mode === key;
        const activeText = dark ? MANGO.surSombre : theme.text;
        const count = modeCounts[key];
        return (
          <Pressable
            key={key}
            onPress={() => pickMode(key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.tab,
              pressed && styles.pressed,
              // D100 5A — la règle (« un mode SANS trajet reste tapable, c'est
              // le chemin de sortie d'un filtre à zéro, mais il s'efface »)
              // vivait ici, dans ce seul composant : le site ne l'a donc jamais
              // eue, et ses onglets invitaient à un geste sans issue. Elle est
              // sortie dans `lib/search-facets.ts`, que les deux fronts
              // recopient et qu'une fiche compare à l'octet près.
              isEmptyFacet(count, active) && styles.tabEmpty,
              active
                ? {
                    backgroundColor: dark ? avecOpacite(MANGUE, 0.15) : MANGO.fondClair,
                    borderColor: avecOpacite(MANGUE, 0.5),
                  }
                : { backgroundColor: theme.backgroundElement, borderColor: 'transparent' },
            ]}>
            <ThemedText
              type="smallBold"
              style={{ color: active ? activeText : theme.textSecondary }}>
              {t(`tabs.${key}`)}
            </ThemedText>
            {/* Le compte en TEXTE, plus en pastille dans la pastille : même
                information, ~16 pt de moins par pastille. */}
            <ThemedText
              style={[
                styles.tabCount,
                { color: active ? (dark ? MANGO.surSombre : MANGO.encreSurFondClair) : theme.textSecondary },
              ]}>
              {count}
            </ThemedText>
          </Pressable>
        );
      })}
      </ScrollView>
      {/* « Filtres » vit avec les filtres, épinglé HORS du défilement — et
          réduit à son ICÔNE : le mot coûtait ~50 pt sur une rangée qui
          débordait déjà. Le point mangue dit qu'un filtre est posé, ce que
          le mot ne disait pas davantage. */}
      <View style={[styles.filtersDivider, { backgroundColor: theme.backgroundSelected }]} />
      <Pressable
        onPress={() => setFiltersOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={filtersActive ? t('filters.active') : t('filters.title')}
        style={({ pressed }) => [
          styles.filtersButton,
          { backgroundColor: theme.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <Ionicons name="options-outline" size={18} color={theme.text} />
        {filtersActive && <View style={[styles.filtersDot, { borderColor: theme.backgroundElement }]} />}
      </Pressable>
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        {state.kind === 'results' ? (
          <>
            {/* La cible du flou Android : tout ce qui passe sous l'en-tête.
                Sur iOS c'est un simple View, le flou est natif. */}
            <BlurTargetView ref={blurTargetRef} style={styles.listArea}>
              <Animated.View style={[styles.listArea, { opacity: listOpacity }]}>
              {/* `Reanimated.FlatList` et non `FlatList` : seul un
                  conteneur animé sait appeler le worklet de défilement. */}
              <Reanimated.FlatList<TripSearchResult>
                ref={listRef}
                data={state.page.trips}
                keyExtractor={(trip) => trip.id}
                renderItem={({ item }) => (
                  // Le poids CHOISI par le membre, qui décide du libellé de la
                  // mention — jamais celui que le serveur a utilisé (D99 bis).
                  <TripResultCard trip={item} poidsChoisiKg={weightKg} />
                )}
                // Le titre et le compte DÉFILENT avec la liste (seuls la
                // barre récap et les pastilles collent). Deux coupes du
                // 16/10, ~60 pt récupérés en haut d'un écran de 844 :
                // le sous-titre « Affinez avec un départ… » (il expliquait
                // UNE fois et coûtait deux lignes à CHAQUE recherche — et
                // c'était le seul vouvoiement de l'app), et le titre
                // générique, que la pastille « Tout » et la pilule
                // « Partout » disaient déjà. Un titre qui NOMME la
                // recherche reste : lui porte une information.
                ListHeaderComponent={
                  state.page.trips.length > 0 ? (
                    <View style={styles.resultsHeader}>
                      {dynamicTitle !== null && (
                        <ThemedText type="subtitle">{dynamicTitle}</ThemedText>
                      )}
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('results', { count: state.page.totalCount })}
                      </ThemedText>
                    </View>
                  ) : undefined
                }
                ListEmptyComponent={
                  <View style={styles.empty}>
                    <View
                      style={[styles.emptyIcon, { backgroundColor: theme.backgroundElement }]}>
                      <Ionicons name="search-outline" size={26} color={theme.textSecondary} />
                    </View>
                    <ThemedText type="smallBold" style={styles.centered}>
                      {t('empty.title')}
                    </ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.centered}>
                      {t('empty.body')}
                    </ThemedText>
                  </View>
                }
                ListFooterComponent={
                  state.loadingMore ? (
                    <ActivityIndicator color={Brand.mango} style={styles.spinner} />
                  ) : undefined
                }
                onEndReached={loadMore}
                onEndReachedThreshold={0.4}
                contentContainerStyle={[
                  styles.list,
                  { paddingTop: headerHeight },
                  // Centrer l'état vide sur la zone RÉELLEMENT visible : sans
                  // cela, le padding de l'en-tête collant décale le bloc vers
                  // le bas et il n'est plus au milieu de l'écran.
                  state.page.trips.length === 0 && { paddingBottom: headerHeight },
                ]}
                scrollIndicatorInsets={{ top: Math.max(0, headerHeight - insets.top) }}
                keyboardShouldPersistTaps="handled"
              />
              </Animated.View>
            </BlurTargetView>
            {/* L'en-tête collant : barre récap (ou formulaire rouvert) +
                pastilles sur fond flouté, encoche comprise. Sa hauteur mesurée
                dégage le haut de la liste (une frame de latence, invisible). */}
            <View
              style={styles.stickyHeader}
              onLayout={(event) => setHeaderHeight(Math.round(event.nativeEvent.layout.height))}>
              <BlurView
                style={StyleSheet.absoluteFill}
                tint={dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
                intensity={90}
                blurMethod="dimezisBlurViewSdk31Plus"
                blurTarget={blurTargetRef}
              />
              <View style={[styles.stickyContent, { paddingTop: insets.top }]}>
                {searchBar}
                {transportTabs}
                {/* 2 px qui balaient : l'app DIT qu'elle travaille sans rien
                    masquer. Invisible (hauteur réservée) au repos. */}
                <View style={styles.sweepTrack}>
                  {refreshing && (
                    <Animated.View
                      style={[
                        styles.sweepBar,
                        {
                          width: sweepWidth * 0.34,
                          transform: [
                            {
                              translateX: sweep.interpolate({
                                inputRange: [0, 1],
                                outputRange: [-sweepWidth * 0.34, sweepWidth],
                              }),
                            },
                          ],
                        },
                      ]}
                    />
                  )}
                </View>
              </View>
            </View>
          </>
        ) : (
          <View style={[styles.flowArea, { paddingTop: insets.top }]}>
            {searchBar}

            {state.kind === 'idle' && (
              <View style={styles.idle}>
                <ThemedText themeColor="textSecondary" style={styles.centered}>
                  {t('prompt')}
                </ThemedText>
                {corridors !== null && (
                  <View style={styles.corridors}>
                    <ThemedText
                      type="small"
                      themeColor="textSecondary"
                      style={styles.corridorsLabel}>
                      {t('corridors.label')}
                    </ThemedText>
                    <ThemedText type="smallBold">{t('corridors.title')}</ThemedText>
                    {corridors.map((corridor) => (
                      <Pressable
                        key={`${corridor.fromCity}→${corridor.toCity}`}
                        onPress={() => openCorridor(corridor)}
                        style={({ pressed }) => pressed && styles.pressed}>
                        <ThemedView type="backgroundElement" style={styles.corridorChip}>
                          <ThemedText type="smallBold" style={styles.corridorRoute}>
                            {corridor.fromCity} <ThemedText style={styles.arrow}>→</ThemedText>{' '}
                            {corridor.toCity}
                          </ThemedText>
                          <ThemedText type="small" themeColor="textSecondary">
                            {t('corridors.tripCount', { count: corridor.count })}
                          </ThemedText>
                        </ThemedView>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            )}

            {state.kind === 'loading' && (
              <ActivityIndicator color={Brand.mango} style={styles.spinner} />
            )}

            {state.kind === 'error' && (
              <View style={styles.stateBlock}>
                <ThemedText style={styles.centered}>{state.message}</ThemedText>
                {state.correlationId !== null && (
                  <ThemedText type="code" themeColor="textSecondary" style={styles.centered}>
                    {state.correlationId}
                  </ThemedText>
                )}
                <Pressable onPress={runSearch}>
                  <ThemedText type="linkPrimary">{t('error.retry')}</ThemedText>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* Feuille « Filtres » : le tri serveur pour l'instant — les familles,
            le poids et les horaires suivront avec le formulaire de filtres. */}
        {/* D143 lot 3 — LA FEUILLE EST CELLE DU SYSTÈME.
            `BottomSheet` de `@expo/ui` rend un *sheet* SwiftUI sur iOS et un
            `ModalBottomSheet` Material 3 sur Android. Ce qui disparaît avec le calque
            dessiné : le voile qu'il fallait peindre et rendre tapable, et la POIGNÉE
            qu'on traçait à la main (`styles.sheetHandle`) — le système la pose, à sa
            taille, dans sa couleur, et c'est lui qui sait la faire glisser.
            Les détentes `half` / `full` sont ce qu'aucun `Modal` React Native ne sait
            rendre : une feuille de filtres qui s'ouvre à mi-hauteur et qu'on agrandit
            d'un geste, au lieu d'un plein écran imposé. */}
        <BottomSheet
          isPresented={filtersOpen}
          onDismiss={() => setFiltersOpen(false)}
          snapPoints={['half', 'full']}>
          {/* **D148 1D — `RNHostView` N'EST PAS UN ORNEMENT : SANS LUI, RIEN NE RÉPOND.**
              Signalé sur iPhone (« la feuille s'ouvre, rien ne répond dedans ») et
              REPRODUIT sur l'émulateur Android — donc la cause est commune, pas
              propre à une plateforme.

              `@expo/ui` 58 monte l'hôte de la feuille avec `pointerEvents: "none"`
              (lu dans `index.ios.js` ET `index.android.js`) : son chrome natif reste
              interactif — poignée, voile — mais le sous-arbre React Native hébergé
              ne reçoit AUCUN toucher. La bibliothèque le dit elle-même dans son
              avertissement de `Host` imbriqué : « React Native can't see where, so
              its layout and `measure()` can be wrong, and a `Pressable` inside it
              can cancel its press. Wrap the nested `Host` in `RNHostView` ».

              Les DEUX symptômes y étaient, mesurés par `uiautomator dump` :
                · `clickable=false` sur TOUS les nœuds, rangées de tri comprises ;
                · bornes `[0,0][0,0]` sur l'indication de poids et les cinq
                  préréglages — ils se peignaient sans rien occuper.

              **`matchContents` RESTE À SON DÉFAUT (`false`), ET C'EST UNE CORRECTION.**
              Le premier jet passait `{{ vertical: true }}` — « la hauteur vient du
              contenu » — et le contenu dépassait alors la détente de la feuille :
              les dernières lignes étaient TRONQUÉES. Régression vue à l'écran et
              signalée dans l'heure.

              Le défaut rend la taille du PARENT, donc celle de la détente : le
              contenu s'y inscrit et c'est le `ScrollView` qui défile. *Une feuille
              à détentes connaît déjà sa hauteur ; lui faire prendre celle de son
              contenu, c'est lui retirer la seule chose qu'elle savait.* */}
          <RNHostView>
          <ThemedView style={styles.sheet}>
            <ThemedText type="smallBold" style={styles.sheetTitle}>
              {t('filters.title')}
            </ThemedText>
            {/* D102 — la feuille porte quatre sections depuis ce lot (tri,
                colis, confiance, familles) : elle DOIT défiler, sinon les
                dernières sortent de l'écran sur un petit téléphone. La poignée
                et le titre restent fixes au-dessus. */}
            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetScrollContent}
              showsVerticalScrollIndicator={false}>
            {/* **D206 — LA LISTE GROUPÉE VIENT DU GABARIT, elle n'est plus
                redessinée.** Le commentaire des préréglages de poids, plus bas,
                revendique « la grammaire du système » ; mesuré sur la capture du
                05/12, cette liste-ci avait un pas de 48 pt, celle des poids de
                56,7 — même style de rangée, deux pas — et aucune des deux n'avait
                de séparateur. `BlocDeReglages` porte les trois : 44 pt, séparateur
                EN RETRAIT, et pas de trait sous la dernière rangée. Son
                `retrait={0}` existe depuis D150 1G pour les listes sans icône de
                tête. *Une source de vérité qu'on n'importe pas est un commentaire*
                (D110). */}
            {/* Le titre reste celui de la FEUILLE, pas celui du bloc : les deux
                autres sections (confiance, familles) ne sont pas des blocs et
                ne peuvent pas en porter un. Deux traitements de titre dans une
                seule feuille auraient été l'incohérence même que ce lot
                corrige. */}
            <ThemedText type="small" themeColor="textSecondary" style={styles.sheetSection}>
              {t('filters.sortBy')}
            </ThemedText>
            <BlocDeReglages retrait={0}>
              {SORT_OPTIONS.map((option) => (
                <RangeeDeChoix
                  key={option}
                  libelle={t(`filters.${option}`)}
                  choisi={sort === option}
                  onPressAction={() => pickSort(option)}
                />
              ))}
            </BlocDeReglages>

            {/* ── Ton colis (D101) ──
                Le site fait glisser un curseur : geste de souris, précis au
                pixel. Ici on avance PAS À PAS et on propose des valeurs
                d'usage — viser un cran parmi 59 sur une piste large d'un
                écran, c'est ~8 px par cran, et l'Expéditeur VISE un poids
                qu'il connaît plutôt qu'il n'explore un continuum. Mêmes
                nombres que le site (`parcel-weight.ts`), geste natif :
                exactement la doctrine A207 du calendrier. */}
            <View style={styles.sheetWeight}>
              <View style={styles.sheetWeightHead}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.sheetSection}>
                  {t('filters.yourParcel')}
                </ThemedText>
                {weightKg !== null && (
                  <Pressable
                    onPress={() => pickWeight(null)}
                    accessibilityRole="button"
                    hitSlop={8}
                    style={({ pressed }) => pressed && styles.pressed}>
                    <ThemedText type="smallBold" style={{ color: Brand.mango }}>
                      {t('filters.clearWeight')}
                    </ThemedText>
                  </Pressable>
                )}
              </View>

              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => pickWeight(stepParcelKg(weightKg ?? exempleKg, -1))}
                  disabled={weightKg !== null && !canStepParcelKg(weightKg, -1)}
                  accessibilityRole="button"
                  accessibilityLabel={t('filters.lighter')}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundElement },
                    weightKg !== null && !canStepParcelKg(weightKg, -1) && styles.stepperOff,
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons name="remove" size={20} color={theme.text} />
                </Pressable>

                <View style={styles.stepperValue}>
                  <ThemedText type="title" style={styles.stepperNumber}>
                    {formatParcelKg(weightKg ?? exempleKg, localeTag)} kg
                  </ThemedText>
                  {/* La carte dit « estimation » tant que rien n'est choisi :
                      la feuille doit dire la MÊME chose, au même moment. */}
                  <ThemedText type="small" themeColor="textSecondary">
                    {weightKg === null ? t('filters.weightAssumed') : t('filters.weightChosen')}
                  </ThemedText>
                </View>

                <Pressable
                  onPress={() => pickWeight(stepParcelKg(weightKg ?? exempleKg, 1))}
                  disabled={weightKg !== null && !canStepParcelKg(weightKg, 1)}
                  accessibilityRole="button"
                  accessibilityLabel={t('filters.heavier')}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundElement },
                    weightKg !== null && !canStepParcelKg(weightKg, 1) && styles.stepperOff,
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons name="add" size={20} color={theme.text} />
                </Pressable>
              </View>

              {/* **D148 1D — LES PRÉRÉGLAGES SONT DES LIGNES, PLUS DES PASTILLES.**
                  C'est un choix de FORME, pas un correctif — et il faut le dire,
                  parce que j'ai d'abord cru le contraire.

                  `uiautomator dump` donnait `[0,0][0,0]` sur les cinq pastilles, et
                  j'en ai conclu qu'elles étaient cassées. **C'était ma lecture qui
                  l'était** : l'outil ne mesure que ce qui est POSÉ dans la zone
                  visible de l'hôte natif. Les pastilles étaient simplement sous la
                  ligne de flottaison de la détente ; un glissement les y amène et
                  elles mesurent. Vérifié : après défilement, `1 kg` passe de
                  `[0,0][0,0]` à `[105,2074][975,2195]`, et le toucher fait passer le
                  poids de 2 kg à 1 kg.

                  > Un outil qui ne mesure qu'une partie de l'écran répond à une
                  > question plus étroite que celle qu'on lui pose.

                  Le passage en lignes reste, pour une raison qui n'a rien à voir :
                  **c'est la grammaire du système**. Une liste groupée, libellé à
                  gauche, coche à droite — celle des Réglages d'iOS et des listes
                  Material. Les pastilles étaient un idiome du web importé sur un
                  téléphone, et elles faisaient doublon avec les `−`/`+` juste
                  au-dessus, qui disent déjà « choisis une valeur ». */}
              {/* Le plancher de facturation (D81) s'explique LÀ OÙ l'on règle
                  son colis — la carte, elle, ne doit ni le répéter ni le
                  contredire (D99 bis, D100 2A). D206 le met dans le `pied` du
                  bloc : *une phrase appartient au groupe, pas à une rangée*
                  (D149, D154). */}
              <BlocDeReglages
                retrait={0}
                pied={t('filters.lightParcel', { kg: BILLING_FLOOR_KG })}>
                {PARCEL_PRESETS_KG.map((preset) => (
                  /* D108 — le NOMBRE BRUT part au message, qui le met en forme en
                     `{kg, number}` : c'est ICU qui connaît la langue du lecteur, pas
                     l'écran. Mon premier jet passait `formatParcelKg(...)` déjà mis en
                     forme — les deux fautes que la fiche de D108 interdit, commises
                     ensemble, et attrapées par elle. */
                  <RangeeDeChoix
                    key={preset}
                    libelle={t('filters.presetKg', { kg: preset })}
                    choisi={weightKg === preset}
                    onPressAction={() => pickWeight(preset)}
                  />
                ))}
              </BlocDeReglages>
            </View>

            {/* ── Confiance et sécurité (D102) ──
                Le site empile quatre cases pleine largeur. Ici, quatre
                pastilles à bascule : une feuille basse se parcourt au pouce,
                et quatre lignes de 44 pt pousseraient « Ton colis » hors de
                l'écran. Mêmes compteurs, même règle du zéro, geste du
                support (A207, D101 2A).
                D100 6A — la section ENTIÈRE suit son contenu : pas d'option
                avec un résultat, pas de titre orphelin. */}
            {trustVisibles.length > 0 && (
              <View style={styles.sheetGroup}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.sheetSection}>
                  {t('filters.trustSafety')}
                </ThemedText>
                <View style={styles.chipsRow}>
                  {trustVisibles.map(({ cle, compte }) => {
                    const choisi = trust[cle];
                    return (
                      <Pressable
                        key={cle}
                        onPress={() => toggleTrust(cle)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: choisi }}
                        hitSlop={{ top: MARGE_TACTILE_DE_PASTILLE, bottom: MARGE_TACTILE_DE_PASTILLE }}
                        style={({ pressed }) => [
                          styles.chip,
                          {
                            backgroundColor: choisi
                              ? dark ? avecOpacite(MANGUE, 0.15) : MANGO.fondClair
                              : theme.backgroundElement,
                            borderColor: choisi ? avecOpacite(MANGUE, 0.5) : 'transparent',
                          },
                          isEmptyFacet(compte, choisi) && styles.chipEmpty,
                          pressed && styles.pressed,
                        ]}>
                        <ThemedText
                          type="smallBold"
                          style={{ color: choisi ? (dark ? MANGO.surSombre : MANGO.encreSurFondClair) : theme.textSecondary }}>
                          {t(`badges.${cle}`)}
                        </ThemedText>
                        <ThemedText style={[styles.chipCount, { color: theme.textSecondary }]}>
                          {compte}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ── Que veux-tu envoyer ? (D102) ── */}
            <View style={styles.sheetGroup}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.sheetSection}>
                {t('filters.families')}
              </ThemedText>
              <View style={styles.chipsRow}>
                {SEARCH_FAMILIES.map((famille) => {
                  const choisi = families.includes(famille);
                  const compte = facets?.familyCounts?.[famille];
                  return (
                    <Pressable
                      key={famille}
                      onPress={() => toggleFamily(famille)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: choisi }}
                      hitSlop={{ top: MARGE_TACTILE_DE_PASTILLE, bottom: MARGE_TACTILE_DE_PASTILLE }}
                      style={({ pressed }) => [
                        styles.chip,
                        {
                          backgroundColor: choisi
                            ? dark ? avecOpacite(MANGUE, 0.15) : MANGO.fondClair
                            : theme.backgroundElement,
                          borderColor: choisi ? avecOpacite(MANGUE, 0.5) : 'transparent',
                        },
                        isEmptyFacet(compte, choisi) && styles.chipEmpty,
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText
                        type="smallBold"
                        style={{ color: choisi ? (dark ? MANGO.surSombre : MANGO.encreSurFondClair) : theme.textSecondary }}>
                        {t(`families.${famille}`)}
                      </ThemedText>
                      {typeof compte === 'number' && (
                        <ThemedText style={[styles.chipCount, { color: theme.textSecondary }]}>
                          {compte}
                        </ThemedText>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
            </ScrollView>

            {/* ── Le pied FIXE (D262 1A) ────────────────────────────────────
                Le site sert déjà cela en largeur téléphone (`SearchResultsView`:
                « Tout effacer » en tête, corps qui défile, pied fixe portant le
                compteur vivant). La feuille du mobile s'arrêtait à son
                `ScrollView` : **aucun « Réinitialiser » n'existait dans les
                filtres du téléphone**. *La version web sert de référence
                fonctionnelle quand elle est plus complète* (règle transversale
                du backlog) — ici elle l'est.

                Le pied est HORS du `ScrollView` : c'est ce qui le rend fixe. */}
            <View style={styles.sheetFooter}>
              {/* **Il n'apparaît que s'il y a quelque chose à réinitialiser**, et
                  il lit EXACTEMENT la règle qui allume la pastille mangue.
                  A209 interdit d'offrir un geste pour le refuser ensuite : il
                  n'existe donc pas de « Réinitialiser » grisé. */}
              {filtersActive ? (
                <Pressable
                  onPress={reinitialiserLesFiltres}
                  accessibilityRole="button"
                  accessibilityLabel={t('filters.reinitialiser')}
                  hitSlop={8}
                  style={({ pressed }) => [styles.sheetReset, pressed && styles.pressed]}>
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {t('filters.reinitialiser')}
                  </ThemedText>
                </Pressable>
              ) : null}

              {/* **Le compteur ne ment pas pendant qu'il cherche (D262 1B).**
                  Les cinq gestes de filtre relancent la recherche aussitôt, donc
                  `totalCount` est vivant — mais pendant l'aller-retour il porte
                  encore le compte d'AVANT. On dit alors le GESTE, pas le nombre.
                  *Mieux vaut une absence qu'une valeur qui a l'air juste*
                  (D261, D100). */}
              <BoutonPrincipal
                libelle={
                  state.kind === 'results' && !state.refreshing
                    ? t('filters.afficherTrajets', { count: state.page.totalCount })
                    : t('filters.afficherTrajetsEnCours')
                }
                enCours={state.kind === 'loading' || (state.kind === 'results' && state.refreshing)}
                onPressAction={() => setFiltersOpen(false)}
                style={styles.sheetFooterCta}
              />
            </View>
            </ThemedView>
          </RNHostView>
        </BottomSheet>
      </SafeAreaView>
    </ThemedView>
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
  // Le flux « sans liste » (repos, chargement, panne, zéro trajet) : le haut
  // sûr y est un padding manuel — le SafeAreaView ne porte plus l'encoche,
  // pour que la liste du mode résultats puisse passer dessous.
  flowArea: {
    flex: 1,
  },
  listArea: {
    flex: 1,
  },
  stickyHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  stickyContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.one,
  },
  summaryRow: {
    flexDirection: 'row',
    // 'center' et non 'stretch' : la pastille Profil a une hauteur FIXE,
    // en 'stretch' elle se collait en haut de la rangée (décalée de ~13 px
    // sur la capture du 11/10 22h19). `summary` garde son minHeight.
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
    marginBottom: Spacing.three,
  },
  summary: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    paddingHorizontal: Spacing.three,
    paddingVertical: 8,
  },
  summaryTexts: {
    flex: 1,
    gap: 1,
  },
  // Même gabarit que `tab` — hauteur, rayon, espacement : il vit dans la
  // rangée des pastilles, il en parle la langue. Il faisait 52 px de haut
  // et un rayon de 22 contre ~34 px et 999 pour les pastilles : deux
  // langages visuels dans une même rangée (capture du 11/10 22h19).
  filtersButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    // Le carré de 36 est 3 pt plus haut qu'une pastille : la marge basse
    // passe de 4 à 2 pour que la rangée garde exactement sa hauteur.
    marginBottom: Spacing.half,
  },
  // Le point qui remplace le mot : un filtre posé doit se voir sans être lu.
  filtersDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    backgroundColor: Brand.mango,
  },
  resultsHeader: {
    gap: Spacing.half,
    paddingBottom: Spacing.two,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  tabsScroll: {
    flexGrow: 1,
    flexShrink: 1,
    // Débord à GAUCHE seulement : les pastilles touchent le bord de l'écran
    // quand on défile, mais la zone s'ARRÊTE avant « Filtres ». Le débord à
    // droite les faisait glisser SOUS le bouton (« Train » coupé, capture
    // du 11/10 22h19).
    marginLeft: -Spacing.four,
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: Spacing.four,
    paddingRight: Spacing.two,
    paddingBottom: Spacing.one,
  },
  // Le séparateur qui dit « ce qui suit n'est pas une pastille » (motif
  // Airbnb : catégories qui défilent, bouton Filtres épinglé derrière un
  // trait).
  filtersDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: Spacing.one,
    marginBottom: Spacing.two,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tabEmpty: {
    opacity: EMPTY_FACET_OPACITY,
  },
  tabCount: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: Font.bold,
    fontVariant: ['tabular-nums'],
  },
  sweepTrack: {
    height: 2,
    overflow: 'hidden',
    marginHorizontal: -Spacing.four,
  },
  sweepBar: {
    height: 2,
    borderRadius: 1,
    backgroundColor: Brand.mango,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.55)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.five,
    // D148 1D — `maxHeight: '85%'` a été RETIRÉ et remplacé par `flex: 1`. Un
    // pourcentage exige un parent de hauteur DÉFINIE ; dans un hôte natif elle ne
    // l'est pas. `flex: 1` dit « remplis l'hôte », l'hôte prend la taille de la
    // détente, et le `ScrollView` défile dedans : l'intention de D102 est tenue,
    // par le bon mécanisme.
    flex: 1,
  },
  /**
   * **`flex: 1`, et `flexGrow: 0` était un reliquat devenu FAUX ce jour-ci.**
   * Hérité de D102, laissé en place quand D148 1D a remplacé `maxHeight: '85%'`
   * par `flex: 1`, il était inoffensif : un `ScrollView` vertical compose
   * `{ flexGrow: 1, flexShrink: 1 }` SOUS le style fourni, donc `flexShrink: 1`
   * survivait et la feuille se bornait. **Un pied FIXE change la question** :
   * sans croissance, le corps s'arrête à la hauteur de son contenu et le pied
   * remonte avec lui au lieu de rester en bas. (D262 3A)
   */
  sheetScroll: {
    flex: 1,
  },
  /**
   * Le pied vit HORS du `ScrollView` : c'est ce qui le rend fixe. Le trait du
   * haut le détache du contenu qui défile dessous — sans lui, la dernière
   * rangée de pastilles semble coller au bouton.
   */
  sheetFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148,163,184,0.3)',
  },
  /** La largeur appartient à la MISE EN PAGE, pas au bouton (D203). */
  sheetFooterCta: {
    flex: 1,
  },
  sheetReset: {
    paddingVertical: Spacing.two,
  },
  sheetScrollContent: {
    paddingBottom: Spacing.two,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.two,
  },
  sheetTitle: {
    textAlign: 'center',
    fontSize: 15,
    marginBottom: Spacing.three,
  },
  sheetSection: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.one,
  },
  // ── Ton colis (D101) ──
  // D206 — `marginTop` RETIRÉ : le bloc qui précède sort déjà avec
  // `ESPACE_ENTRE_BLOCS` (24 pt). Le cumuler donnerait 36 pt au-dessus du trait.
  sheetWeight: {
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148,163,184,0.3)',
    gap: Spacing.two,
  },
  sheetWeightHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  // 44 pt : la cible tactile du système. Un pas-à-pas se touche vite et
  // plusieurs fois de suite — c'est son seul avantage sur une piste.
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperOff: {
    opacity: EMPTY_FACET_OPACITY,
  },
  stepperValue: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  stepperNumber: {
    fontSize: 22,
    // 1,36 — le plancher d'interligne du dépôt est 1,35, et une fiche le
    // garde (`typography.spec.ts`). Elle a attrapé ce style au premier essai.
    lineHeight: 30,
  },
  // ── Confiance et familles (D102) ──
  // D206 — idem : la marge basse du bloc des poids sépare déjà les sections.
  sheetGroup: {
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148,163,184,0.3)',
    gap: Spacing.two,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  /**
   * **Le DESSIN fait 44 (cible d'Apple) ; `MARGE_TACTILE_DE_PASTILLE` porte le
   * reste jusqu'aux 48 de Material.** Elle est DÉRIVÉE de
   * `CIBLE_TACTILE_MINIMALE`, jamais écrite : si la constante du dépôt bouge,
   * la marge suit. Elle vaut exactement la moitié de l'écart entre pastilles,
   * donc les zones se touchent sans se chevaucher. (D262 2A/2B)
   */
  chip: {
    minHeight: HAUTEUR_DE_PASTILLE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipEmpty: {
    opacity: EMPTY_FACET_OPACITY,
  },
  chipCount: {
    fontSize: 11,
  },
  idle: {
    gap: Spacing.four,
    paddingTop: Spacing.three,
  },
  centered: {
    textAlign: 'center',
  },
  corridors: {
    gap: Spacing.two,
  },
  corridorsLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  corridorChip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  corridorRoute: {
    flexShrink: 1,
  },
  arrow: {
    color: Brand.mango,
  },
  pressed: {
    opacity: 0.7,
  },
  stateBlock: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.four,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.six,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  spinner: {
    paddingTop: Spacing.four,
  },
  list: {
    gap: Spacing.two,
    // Occupe la fenêtre même vide : c'est ce qui permet à l'état vide de se
    // centrer au lieu de se tasser sous l'en-tête.
    flexGrow: 1,
    // La barre du SYSTÈME passe sur le contenu : sans cette réserve, la dernière
    // carte meurt dessous (capture du 28/09 au soir, revue le 01/12 avec la barre
    // native). Le haut est dégagé dynamiquement par la hauteur mesurée de
    // l'en-tête collant.
    paddingBottom: ReserveBasse + Spacing.six,
  },
});
