/**
 * favorites.tsx — l'onglet « Favoris » (A210).
 * ============================================
 * Il regroupe les TROIS objets de la même famille — ce que j'ai mis de côté,
 * ce que j'attends, qui je suis — là où le cœur des cartes de résultat ne
 * menait nulle part (l'impasse consignée en A205).
 *
 *   • Trajets   → `GET /trips/favorites`  (D46) — MÊME DTO que la recherche,
 *                 donc la carte de résultat est réutilisée TELLE QUELLE.
 *   • Alertes   → `GET /saved-routes`     — les alertes de trajet.
 *     (L'IDENTIFIANT reste `wishes` / `WishesSegment` : précédent A144, où
 *      « Yamber » a disparu des écrans sans que `becomeYamber` ne bouge.
 *      *Un libellé se renomme, un identifiant se garde* — le renommer ferait
 *      un diff de 40 lignes sans rien changer pour le membre.)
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
import { estFavori, oublierLEcart, poserLEcart, useVersionDesFavoris } from '@/lib/favoris-state'; // D148 1A
import { BandeauDannulation } from '@/components/ui/bandeau-dannulation'; // P1
import { FENETRE_DANNULATION_MS } from '@/lib/retrait-annulable'; // P1
import {
  annulerLeDernierRetrait,
  confirmerLesRetraits,
  estRetire,
  idEnAttente,
  programmerUnRetrait,
  useVersionDesRetraits,
} from '@/lib/retraits-en-attente'; // D175
import { suivreLeVoyageur } from '@/lib/api/public-user.api'; // D174
import {
  estExpiree,
  expireBientot,
  PROLONGATION_EN_MOIS,
} from '@packages/alertes/cycle-de-vie';

import { Brand, MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { countryName } from '@/lib/country-name';
import { TAILLE_DU_PAYS, libelleDuCorridor } from '@/lib/ville-et-pays';
import { ApiError } from '@/lib/api/client';
import {
  addTripFavorite,
  deleteSavedRoute,
  type FollowedCarrier,
  listFavoriteTrips,
  listMyFollowing,
  listSavedRoutes,
  prolongerUneAlerte,
  type SavedRoute,
  setSavedRouteEmail,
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

  /**
   * D175 ③ — **LE RECHARGEMENT SAIT SE TAIRE.** Une relecture demandée par un
   * retrait confirmé ne doit pas repasser par l'indicateur de chargement : la
   * liste est déjà à l'écran, et la faire disparaître huit secondes après un
   * geste ressemble à une panne. *Ce n'était pas la relecture qui était fautive,
   * c'était le spinner.*
   *
   * Et un échec de relecture SILENCIEUSE ne détruit pas l'écran : on garde ce
   * qui s'y trouve. Un retrait réellement parti au serveur ne doit pas revenir
   * parce que la lecture suivante a échoué.
   */
  const load = useCallback(async (silencieux = false) => {
    if (!silencieux) setState({ kind: 'loading' });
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
      if (silencieux) return;
      setState({
        kind: 'error',
        message: err instanceof ApiError ? err.message : t('error.body'),
        correlationId: err instanceof ApiError ? err.correlationId : null,
      });
    }
  }, [t]);

  /** Ce que les segments appellent : relire sans rien effacer de l'écran. */
  const relire = useCallback(() => load(true), [load]);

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
            {/* `() => void load()` et NON `load` : le paramètre `silencieux`
                recevrait l'événement de pression, qui est VRAI — « Réessayer »
                rechargerait en silence et ne dirait plus rien en cas de second
                échec. *Un paramètre optionnel ajouté à une fonction déjà passée
                en référence change le sens de tous ses appelants*, et c'est
                `tsc` qui l'a dit, pas une relecture. */}
            <Pressable onPress={() => void load()}>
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
            {segment === 'wishes' && (
              <WishesSegment wishes={state.data.wishes} onChangedAction={relire} />
            )}
            {segment === 'carriers' && (
              <CarriersSegment carriers={state.data.carriers} onChangedAction={relire} />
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

  /**
   * **D175 3A — « ANNULER » RÉTABLIT LE FAVORI AU SERVEUR, et c'est un défaut
   * corrigé, pas un ajout.** Le bandeau n'appelait que `oublierLEcart` : la
   * carte revenait à l'écran et le favori **restait supprimé en base**, ce que
   * le prochain passage sur l'onglet (`useFocusEffect`) révélait en le faisant
   * disparaître. *Une annulation qui ne rétablit rien est un mensonge poli.*
   *
   * Pourquoi ici l'annulation écrit, alors qu'elle est gratuite pour les
   * Souhaits et les Voyageurs : **le cœur de la carte écrit AU GESTE**
   * (`trip-result-card.tsx`, cinq écrans), donc le retrait est déjà payé. On ne
   * rend pas le cœur local-d'abord partout pour huit secondes de confort ici.
   * C'est exactement le chemin du site (`useToggleFavorite({ next: true })`) —
   * *les deux fronts ont la même règle, enfin le même effet.*
   *
   * Un refus du serveur repose l'écart : la carte repart, plutôt que de
   * prétendre un favori que la base n'a pas.
   */
  const annulerLeRetrait = useCallback(async (tripId: string) => {
    oublierLEcart(tripId);
    setAnnonce(null);
    try {
      await addTripFavorite(tripId);
    } catch {
      poserLEcart(tripId, false);
    }
  }, []);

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
            if (annonce !== null) void annulerLeRetrait(annonce);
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
          if (annonce !== null) void annulerLeRetrait(annonce);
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

/* ── Segment « Alertes » (identifiant `wishes`, cf. en-tête) ─────────────── */

function WishesSegment({
  wishes,
  onChangedAction,
}: {
  wishes: SavedRoute[];
  onChangedAction: () => Promise<void>;
}) {
  const t = useTranslations('favorites');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const [geste, setGeste] = useState(false);
  /** Le retour du geste de prolongation — réussite comme refus. */
  const [message, setMessage] = useState<string | null>(null);
  /** L'horloge, lue une fois par rendu : les cartes doivent juger ensemble. */
  const maintenant = new Date();

  /**
   * **D175 — LE RETRAIT EST LOCAL D'ABORD, et la confirmation disparaît.**
   *
   * Ce que ce segment faisait : `await deleteSavedRoute(...)` **puis** un
   * rechargement complet de l'écran. La carte restait donc en place pendant
   * l'aller-retour, et l'écran repassait par son indicateur de chargement —
   * c'est le constat de recette, mot pour mot (« il ne disparaît pas
   * immédiatement »), resté vrai ici alors que les deux autres segments étaient
   * corrigés le matin même.
   *
   * **Pourquoi l'alerte de confirmation s'en va.** Elle protégeait d'un geste
   * irréversible, et le geste ne l'est plus : rien n'est détruit pendant la
   * fenêtre de huit secondes. *Demander deux fois une chose réversible est une
   * friction sans objet* (D174).
   *
   * **Pourquoi on ne passe pas par une suppression douce**, l'autre voie que
   * D171 avait nommée : `SavedRoute` est lu par le service qui décide des
   * e-mails d'alerte, et un `deletedAt` y ajouterait un filtre à ne jamais
   * oublier — avec le piège Mongo du champ ABSENT, payé six fois dans ce dépôt.
   * Un filtre oublié là enverrait des e-mails pour une alerte supprimée.
   */
  useVersionDesRetraits();
  const souhaitEnAttente = idEnAttente('souhait');

  /**
   * **QUITTER LE SEGMENT REFERME LA FENÊTRE, IL NE L'ANNULE PAS.** Les trois
   * segments sont rendus conditionnellement : sans ce vidage, changer d'onglet
   * pendant la fenêtre emporterait le minuteur et la suppression n'aurait
   * jamais lieu. *Le membre a demandé un retrait, pas une intention de retrait.*
   */
  useEffect(() => () => confirmerLesRetraits('souhait'), []);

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

  /**
   * **D198 — PROLONGER, le geste qui manquait au téléphone.**
   *
   * Le serveur repousse l'échéance de six mois, rouvre le droit à un
   * avertissement (`expiryWarningSentAt` → `null`) et **repose
   * `isActive: true`** : une alerte éteinte revit, ce qui est tout l'intérêt —
   * le membre retrouve son trajet au lieu de le ressaisir.
   *
   * Le message de réussite est une ligne sous la carte, pas une alerte
   * système : *une confirmation qui demande un geste pour disparaître fait
   * payer le succès.*
   */
  const prolonger = useCallback(
    async (alerte: SavedRoute) => {
      if (geste) return;
      setGeste(true);
      setMessage(null);
      try {
        const faite = await prolongerUneAlerte(alerte.id);
        setMessage(t('wishes.extended', { mois: faite.extendedByMonths ?? PROLONGATION_EN_MOIS }));
        await onChangedAction();
      } catch {
        setMessage(t('wishes.extendError'));
      } finally {
        setGeste(false);
      }
    },
    [geste, onChangedAction, t]
  );

  /**
   * Le serveur n'est appelé qu'à la fermeture de la fenêtre — et le rappel
   * RELIT la liste avant de rendre la main, ce qui permet au masque local de
   * s'effacer sans faire réapparaître la carte (contrat de
   * `programmerUnRetrait`). Une relecture ratée est avalée : un souhait
   * réellement supprimé ne doit pas revenir parce que la lecture a échoué.
   *
   * Pas de garde `geste` ici : il protégeait d'un double envoi réseau, et il
   * n'y a plus d'envoi au moment du geste. `programmerUnRetrait` est de son
   * côté idempotent — un double appui n'offre pas deux annulations.
   */
  const retirer = useCallback(
    (alerte: SavedRoute) => {
      programmerUnRetrait('souhait', alerte.id, async () => {
        await deleteSavedRoute(alerte.id);
        await onChangedAction().catch(() => undefined);
      });
    },
    [onChangedAction]
  );

  /**
   * **L'ÉTAT VIDE SE JUGE SUR CE QUI RESTE** (règle de D171, reprise telle
   * quelle) : `wishes.length` aurait gardé la liste « non vide » après le
   * retrait du dernier souhait — écran blanc, sans phrase.
   */
  const restants = wishes.filter((wish) => !estRetire('souhait', wish.id));

  const bandeau = (
    <BandeauDannulation
      visible={souhaitEnAttente !== null}
      message={t('wishes.removed')}
      libelleDeLAction={t('trips.undo')}
      onAnnulerAction={() => annulerLeDernierRetrait('souhait')}
    />
  );

  if (restants.length === 0) {
    return (
      <>
        {/**
         * **D197 — L'ÉTAT VIDE GAGNE SA PORTE, et la phrase cesse de mentir.**
         *
         * « Crée une alerte pour être prévenu… » est un impératif ; il était
         * servi sans bouton, et `favorite.api.ts` ne savait pas créer. Le
         * serveur, lui, expose `POST /saved-routes` depuis sa première version.
         * *Un état vide qui dit quoi faire doit offrir de le faire* — sinon il
         * décrit une fonction absente, et c'est le défaut que ce lot ferme.
         *
         * Le `action` d'`EtatVide` existait déjà, inutilisé ici : la porte
         * manquait, pas le cadre.
         */}
        <EtatVide
          icon="notifications-outline"
          titre={t('wishes.emptyTitle')}
          corps={t('wishes.emptyBody')}
          action={{
            libelle: t('wishes.emptyAction'),
            onPress: () => router.push('/alerte/nouvelle'),
          }}
        />
        {/* Le bandeau SURVIT à l'état vide : retirer son dernier souhait ne doit
            pas ôter du même geste le moyen de l'annuler. */}
        {bandeau}
      </>
    );
  }

  return (
    <View style={styles.list}>
      {/**
       * **LA PORTE N'EST PAS RÉSERVÉE À L'ÉTAT VIDE.** Elle n'y serait que si
       * créer une deuxième alerte était un cas rare — c'est l'inverse : un
       * membre qui attend un trajet en attend souvent deux (l'aller et le
       * retour), et le serveur en accepte vingt. *Une action offerte seulement
       * quand la liste est vide se perd au premier élément créé*, et c'est
       * exactement ce qu'on vient de corriger côté état vide.
       */}
      <Pressable
        onPress={() => router.push('/alerte/nouvelle')}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.ajouter,
          { borderColor: theme.backgroundSelected },
          pressed && styles.presse,
        ]}>
        <Ionicons name="add" size={18} color={theme.text} />
        <ThemedText type="smallBold">{t('wishes.emptyAction')}</ThemedText>
      </Pressable>
      {restants.map((wish) => (
        <ThemedView key={wish.id} type="backgroundElement" style={styles.card}>
          {/* D125 1D — la pastille « En pause » est partie : `isActive` était
              créé à `true`, filtré sur `true`, et écrit à `false` NULLE PART.
              Elle nommait un état que rien dans le produit ne pouvait
              produire — le défaut de D100.

              **D198 — et c'est ce constat, laissé sans suite pendant un mois,
              qui a mené au vrai défaut.** Personne n'avait tiré le fil : si
              rien n'éteignait une alerte, c'est que l'échéance n'était tenue
              par rien, et qu'une alerte sonnait à vie. Le cron d'expiration
              écrit désormais `isActive: false`, et l'état existe — mais il ne
              revient pas en pastille : il se lit dans la ligne d'échéance
              juste en dessous, et il offre le geste qui le lève. */}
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
          {/**
            * **D198 — LA LIGNE DIT L'ÉTAT, plus seulement une date.**
            *
            * Elle écrivait « Expire le 5 juin 2027 » quoi qu'il arrive, y
            * compris sur une alerte morte depuis six mois — et jusqu'à ce
            * lot, « expirée » ne voulait de toute façon rien dire (rien ne
            * lisait `expiresAt`, rien n'écrivait `isActive: false`).
            * Maintenant que l'échéance est tenue, le mot doit l'être aussi.
            */}
          <ThemedText type="small" themeColor="textSecondary">
            {estExpiree(wish, maintenant)
              ? t('wishes.expired')
              : expireBientot(wish, maintenant)
                ? `${t('wishes.expiringSoon')} · ${formatLongDate(wish.expiresAt, locale)}`
                : t('wishes.expires', { date: formatLongDate(wish.expiresAt, locale) })}
          </ThemedText>

          {/* D125 1C — les gestes que le serveur sait faire, et rien de plus :
              la bascule porte sur l'E-MAIL (le seul interrupteur que
              `PATCH /saved-routes/:id` accepte) et la suppression s'annule.
              D198 ajoute le troisième, qui existait côté serveur depuis la
              première version et que seul le site appelait. */}
          <View style={styles.wishActions}>
            {/**
              * **Le même seuil que le site** : expirée OU sous sept jours
              * (`SavedRouteCard.tsx`). Le seuil vit dans la règle partagée,
              * pas dans les deux écrans — *une règle écrite DANS le composant
              * qui s'en sert ne protège qu'une page* (D93).
              */}
            {estExpiree(wish, maintenant) || expireBientot(wish, maintenant) ? (
              <Pressable
                onPress={() => void prolonger(wish)}
                disabled={geste}
                accessibilityRole="button"
                accessibilityState={{ disabled: geste, busy: geste }}
                accessibilityLabel={t('wishes.extend')}
                style={[styles.wishAction, styles.wishActionPleine, geste && styles.presse]}>
                <Ionicons name="refresh" size={15} color={Brand.encreSurMangue} />
                <ThemedText type="small" style={styles.encreSurMangue}>
                  {t('wishes.extend')}
                </ThemedText>
              </Pressable>
            ) : null}

            {/**
              * **D198 — la bascule DISPARAÎT sur une alerte éteinte.** Elle
              * porte sur un e-mail que le serveur n'enverra plus : la laisser
              * offrirait un réglage sans effet. Le site a tranché pareil, le
              * même jour. *Un contrôle qui n'applique pas ce qu'il affiche est
              * pire qu'un contrôle absent* (D100).
              */}
            {!estExpiree(wish, maintenant) ? (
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
            ) : null}

            {/* **D175 — PLUS DE « ES-TU SÛR ? ».** D131 avait choisi l'alerte
                native contre un dépliement, pour une bonne raison (un décalage
                de mise en page sous le pouce fait rater le geste) ; ce qui
                change n'est pas la forme de la confirmation, c'est qu'il n'y a
                plus rien à confirmer — la carte s'en va, et huit secondes
                durant, le serveur n'a rien reçu. */}
            <Pressable
              onPress={() => retirer(wish)}
              accessibilityRole="button"
              accessibilityLabel={t('wishes.delete')}
              style={[styles.wishAction, { borderColor: theme.backgroundSelected }]}>
              <Ionicons name="trash-outline" size={15} color={theme.textSecondary} />
              <ThemedText type="small">{t('wishes.delete')}</ThemedText>
            </Pressable>
          </View>
        </ThemedView>
      ))}

      {/* Le retour du geste de prolongation. `accessibilityLiveRegion` le fait
          entendre : une confirmation qu'un lecteur d'écran ne lit pas n'est
          une confirmation que pour les voyants. */}
      {message !== null ? (
        <ThemedText
          type="small"
          themeColor="textSecondary"
          accessibilityLiveRegion="polite"
          style={styles.centered}>
          {message}
        </ThemedText>
      ) : null}

      {bandeau}
    </View>
  );
}

/* ── Segment « Voyageurs » ───────────────────────────────────────────────── */

function CarriersSegment({
  carriers,
  onChangedAction,
}: {
  carriers: FollowedCarrier[];
  onChangedAction: () => Promise<void>;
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
   *
   * **D175 — CETTE MÉCANIQUE VIVAIT ICI, ET ELLE PERDAIT DES ÉCRITURES.** Un
   * `useState` pour l'annonce, un `useEffect` pour le minuteur : retirer un
   * deuxième Voyageur pendant la fenêtre du premier nettoyait le minuteur du
   * premier, qui restait **masqué à l'écran et suivi en base** ; et changer de
   * segment emportait l'attente avec le démontage. Les deux défauts ont la même
   * cause — *la fenêtre vivait dans le composant qui l'affiche* — et la même
   * correction : `retraits-en-attente.ts`, hors de React.
   */
  useVersionDesRetraits();
  const slugEnAttente = idEnAttente('voyageur');

  /** Quitter le segment CONFIRME ce qui attend. Voir `WishesSegment`. */
  useEffect(() => () => confirmerLesRetraits('voyageur'), []);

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
          onPress: () =>
            programmerUnRetrait('voyageur', slug, async () => {
              await suivreLeVoyageur(slug, false);
              await onChangedAction().catch(() => undefined);
            }),
        },
      ]);
    },
    [onChangedAction, t]
  );

  const restants = carriers.filter(({ user }) => !estRetire('voyageur', user.publicSlug));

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
          visible={slugEnAttente !== null}
          message={t('carriers.unfollowed')}
          libelleDeLAction={t('trips.undo')}
          onAnnulerAction={() => annulerLeDernierRetrait('voyageur')}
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
        visible={slugEnAttente !== null}
        message={t('carriers.unfollowed')}
        libelleDeLAction={t('trips.undo')}
        onAnnulerAction={() => annulerLeDernierRetrait('voyageur')}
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
  /** La porte de création, bordée et non pleine : c'est une action ORDINAIRE
   *  au-dessus d'une liste, pas le geste attendu de l'écran. */
  ajouter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 44,
    borderRadius: Spacing.three,
    borderWidth: 1,
  },
  presse: { opacity: 0.6 },
  /** Le geste ATTENDU d'une alerte échue : plein, quand ses voisins sont bordés. */
  wishActionPleine: { backgroundColor: Brand.mango, borderColor: Brand.mango },
  /** L'encre sur une surface mangue appartient à la MARQUE (D178 lot 2b). */
  encreSurMangue: { color: Brand.encreSurMangue },
});
