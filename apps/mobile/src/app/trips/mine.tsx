/**
 * trips/mine.tsx — MES TRAJETS (D111 quinquies).
 * ================================================
 * Le domicile du Voyageur : ce qu'il a en ligne, ce qu'il n'a pas fini, ce
 * qui est passé. C'est la page que le brouillon serveur (D111 quater)
 * rendait nécessaire — le seuil de publication ne proposait que le brouillon
 * le PLUS RÉCENT, ce qui suffit tant qu'on en a un, pas quand on en a trois.
 *
 * TROIS SECTIONS, ET DEPUIS D150 UN FILTRE — LE REFUS D'ICI EST RÉPONDU.
 * Ce fichier disait : « un écran vide qu'on a provoqué soi-même se lit comme une
 * panne ». **C'est vrai d'un écran vide, pas d'un écran qui DIT qu'il est vide** :
 * une section sans ligne affiche désormais « Rien dans cette section », au lieu
 * de rendre un bloc sans rangée. Et l'écran s'OUVRE sur la section qui demande
 * un geste (`segmentDOuverture`), donc on n'y atterrit jamais par hasard.
 *
 * L'autre moitié — « les sections montrent tout d'un coup d'œil » — reposait sur
 * le VOLUME : `GET /trips/my` appelle `findMany` **sans `take`**, donc un
 * Voyageur qui a publié quarante trajets reçoit quarante lignes, et « d'un coup
 * d'œil » devient faux. **Aucun TRI n'est ajouté pour autant** (D150 1A) :
 * l'ordre est décidé et écrit — voyage le plus proche d'abord.
 *
 * ET LES CARTES SONT DEVENUES DES RANGÉES d'un bloc groupé : la bordure et le
 * `borderRadius: 16` de chaque carte sont portés une seule fois par le bloc.
 *
 * UNE ACTION PAR CARTE, celle qui fait AVANCER le trajet (finir un
 * brouillon, remettre en ligne une pause). Les gestes qui défont — annuler,
 * supprimer — sont en second et DEMANDENT CONFIRMATION : ils retirent une
 * annonce que des Expéditeurs ont peut-être déjà repérée.
 *
 * ET L'APP NE DÉCIDE RIEN. Chaque trajet arrive avec ses `allowedActions`,
 * calculées par la machine à états du serveur, qui connaît les réservations
 * en cours. Un bouton n'apparaît que si le serveur l'autorise — sinon on
 * promettrait un geste qu'il refusera (D72).
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { BackButton } from '@/components/back-button';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { FiltreDeSections } from '@/components/activite/filtre-de-sections';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { IdentityGate } from '@/components/identity-gate';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useChoixDuBillet } from '@/hooks/use-choix-du-billet';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { ApiError } from '@/lib/api/client';
import { ECART_RETOUR_TITRE, GOUTTIERE } from '@/lib/gabarit-de-page';
import { PHOTO_MAX_MB } from '@/lib/api/upload.api';
import {
  annulerLeTrajet,
  mesTrajets,
  mettreEnPause,
  remettreEnLigne,
  restaurerLeTrajet,
} from '@/lib/api/my-trips.api';
import { retirerLeBillet } from '@/lib/api/publish.api';
import {
  billetsDuTrajet,
  cleDuRefus as cleDuRefusDuBillet,
  leBadgeTombe,
  offreDeRetrait,
  type BilletDuTrajet,
} from '@/lib/billets-du-trajet';
import { deposerLeBillet, supprimerLeBrouillon } from '@/lib/api/publish.api';
import {
  actionMiseEnAvant,
  offreDeGestion,
  offreDeRepublication,
  SECTIONS,
  grouperLesTrajets,
  peut,
  trajetDeLApi,
  type SectionDeTrajet,
  type TrajetDeLaListe,
} from '@/lib/mes-trajets';
import { segmentDOuverture } from '@/lib/segment-d-ouverture';
import { intlTagFor } from '@/lib/number-format';
import { formatPerKg } from '@/lib/pricing-example';
import { remplacerLeBrouillon } from '@/lib/publish-draft';
import { repriseDuTrajet, republicationDuTrajet } from '@/lib/publish-reverse';
import { formatDayMonth } from '@/lib/trip-format';
import { countryName } from '@/lib/country-name';
import { habillageDuTon, tonDuTrajet } from '@/lib/ton-du-statut';
import { libelleVilleEtPays } from '@/lib/ville-et-pays';
import { revenir } from '@/lib/revenir';

/** Le pays dans la langue du LECTEUR ; vide si le code est inconnu. */
function paysDe(code: string | null, locale: string): string {
  return countryName(code, locale) ?? '';
}

function MesTrajetsContent() {
  const t = useTranslations('myTrips');
  const locale = useLocale() as SupportedLocale;
  const tag = intlTagFor(locale);
  const theme = useTheme();
  const sombre = useColorScheme() === 'dark';
  const topInset = useTopInset();

  const [bruts, setBruts] = useState<Record<string, unknown>[] | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);
  /**
   * **`null` = « le membre n'a pas choisi », pas « aucune section ».** Tant
   * qu'il n'a rien touché, la section est CALCULÉE à chaque rendu, donc elle
   * suit l'arrivée des données — mémoriser un défaut le figerait sur la valeur
   * connue avant la réponse du serveur (famille de D106).
   */
  const [choisie, setChoisie] = useState<SectionDeTrajet | null>(null);

  /**
   * **LE RETRAIT D'UN BILLET (R32.3, D292).** Un seul identifiant en vol : on ne
   * retire qu'une pièce à la fois, et c'est celle dont le bouton tourne.
   * `null` = aucun retrait en cours — *« rien » et « on ne sait pas » ne sont
   * pas le même « rien »* (D156), mais ici il n'y a rien à ignorer : un retrait
   * est un geste, pas un état du serveur.
   */
  const [retraitEnVol, setRetraitEnVol] = useState<string | null>(null);
  const [erreurDuRetrait, setErreurDuRetrait] = useState<string | null>(null);

  const recharger = useCallback(async () => {
    const trajets = await mesTrajets();
    setBruts(trajets as Record<string, unknown>[]);
  }, []);

  /**
   * **RETIRER UN BILLET DÉPOSÉ.**
   *
   * La confirmation **nomme la conséquence** plutôt que de demander « es-tu
   * sûr » : si c'était le dernier billet vérifié, le badge « Voyage vérifié »
   * tombe — c'est le serveur qui le recalcule (`syncTripTicketStatus`), et
   * *une sortie qui détruit se paie une fois, en silence, et sans deuxième
   * chance* (D283 1F).
   *
   * **Aucune garde contre le double appel** : la route est idempotente (dette
   * D-3, elle répond 200 « déjà supprimé »). *Un garde client qui réplique une
   * garantie serveur est une seconde vérité qui finira par diverger.*
   *
   * On **relit la liste** au lieu de retirer la rangée à la main : la synthèse
   * du billet et le badge sont calculés par le serveur, et *un écran qui déduit
   * ce que le serveur recalcule invente une seconde vérité.*
   */
  const retirerCeBillet = useCallback(
    (tripId: string, billet: BilletDuTrajet, billets: readonly BilletDuTrajet[]) => {
      const perteDuBadge = leBadgeTombe(billets, billet.id);
      Alert.alert(
        t('ticket.removeTitle'),
        perteDuBadge ? t('ticket.removeBadgeWarning') : t('ticket.removeBody'),
        [
          { text: t('ticket.removeCancel'), style: 'cancel' },
          {
            text: t('ticket.removeConfirm'),
            style: 'destructive',
            onPress: () => {
              setErreurDuRetrait(null);
              setRetraitEnVol(billet.id);
              void (async () => {
                try {
                  await retirerLeBillet(tripId, billet.id);
                  await recharger();
                } catch (e) {
                  const cle = cleDuRefusDuBillet(
                    (e as { details?: { code?: unknown } })?.details?.code
                  );
                  setErreurDuRetrait(cle === null ? t('ticket.removeError') : t(cle));
                } finally {
                  setRetraitEnVol(null);
                }
              })();
            },
          },
        ]
      );
    },
    [recharger, t]
  );

  // À chaque RETOUR sur l'écran, pas au seul montage : on en revient après
  // avoir publié, repris ou supprimé un trajet.
  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      void mesTrajets().then((trajets) => {
        if (vivant) setBruts(trajets as Record<string, unknown>[]);
      });
      return () => {
        vivant = false;
      };
    }, [])
  );

  const trajets = (bruts ?? [])
    .map(trajetDeLApi)
    .filter((trajet): trajet is TrajetDeLaListe => trajet !== null);
  // D238 — le classement a besoin de L'HEURE : un trajet publié dont le départ
  // est passé n'est plus « En ligne ». `useMemo` sur `trajets` seulement, comme
  // avant : l'horloge ne doit pas faire recalculer l'écran à chaque rendu, et
  // une bascule de section à la seconde près n'a aucun sens (on juge le JOUR).
  //
  // **R32.4 (D294) — UN SEUL instant, et il est maintenant NOMMÉ.** Il était
  // construit à l'appel ; `offreDeRepublication` le lit aussi, et deux `new
  // Date()` pourraient ranger une carte dans « Passés » tout en lui refusant
  // l'offre qui n'appartient qu'à cette section. *Deux trajets de la même page
  // ne se jugent pas à deux moments différents* (A199) — ni deux règles
  // appliquées au même trajet.
  const maintenant = new Date();
  const groupes = grouperLesTrajets(trajets, maintenant);

  /** Combien de lignes porte une section — `grouperLesTrajets` retire les vides. */
  const compterLaSection = (section: SectionDeTrajet) =>
    groupes.find((groupe) => groupe.section === section)?.trajets.length ?? 0;

  const section = choisie ?? segmentDOuverture(SECTIONS, compterLaSection);
  const visibles = groupes.find((groupe) => groupe.section === section)?.trajets ?? [];

  /** Un geste de cycle de vie : il JETTE, et son refus se montre. */
  const agir = useCallback(
    async (trajet: TrajetDeLaListe, geste: () => Promise<unknown>) => {
      setOccupe(trajet.id);
      try {
        await geste();
        await recharger();
      } catch (erreur) {
        const code = erreur instanceof ApiError ? erreur.code : null;
        Alert.alert(
          t('title'),
          code === 'TRIP_HAS_ACTIVE_DEALS' ? t('failedDeals') : t('failed')
        );
      } finally {
        setOccupe(null);
      }
    },
    [recharger, t]
  );

  /**
   * D129 — REDÉPOSER UN BILLET REFUSÉ, NATIVEMENT.
   *
   * Le geste de choix vit dans `useChoixDuBillet` (il sert aussi au tunnel de
   * publication) ; le dépôt JETTE ici, au contraire de la publication : c'est
   * un geste demandé, seul, dont l'échec doit se voir.
   *
   * Et on RECHARGE : le serveur remet la synthèse « en attente » dès qu'un
   * billet arrive (`ticket-status.rules.ts`), donc le bloc de refus doit
   * disparaître de lui-même. Le dire sans le relire serait affirmer un état
   * qu'on n'a pas vérifié.
   */
  const { choisir, envoiEnCours: envoiDuBillet, erreur: erreurDuBillet } = useChoixDuBillet({
    onRefus: () => Alert.alert(t('ticket.permissionTitle'), t('ticket.permissionBody')),
  });

  const redeposerLeBillet = useCallback(
    async (trajet: TrajetDeLaListe) => {
      const document = await choisir();
      if (document === null) return;
      setOccupe(trajet.id);
      try {
        await deposerLeBillet(trajet.id, document);
        await recharger();
        Alert.alert(t('ticket.refusedTitle'), t('ticket.resubmitted'));
      } catch {
        Alert.alert(t('ticket.refusedTitle'), t('ticket.errorFAILED'));
      } finally {
        setOccupe(null);
      }
    },
    [choisir, recharger, t]
  );

  /**
   * Reprendre un trajet dans le tunnel — brouillon à finir, ou trajet publié à
   * corriger (R25.3). **Un seul geste pour les deux**, parce que c'est le même :
   * relire, poser, pousser.
   *
   * La règle pure DÉCIDE (quoi poser, où aller) et l'écran AGIT — et la route
   * n'a qu'un domicile : *une quatrième copie choisirait peut-être
   * `/publish-trip/review`, et deux portes mèneraient au même tunnel par deux
   * marches différentes* (D282 1G).
   */
  const reprendre = useCallback((trajet: Record<string, unknown>) => {
    const reprise = repriseDuTrajet(trajet);
    remplacerLeBrouillon(reprise.brouillon);
    router.push(reprise.route);
  }, []);

  /**
   * **R32.4 (D294) — REPUBLIER : le même tunnel, un trajet NEUF.**
   *
   * La règle pure décide **quoi poser et où aller** (et surtout ce qu'elle
   * VIDE : l'identifiant, le statut d'origine, les dates, la référence) ;
   * l'écran agit. Même forme que `reprendre` juste au-dessus, et **la même
   * route** — *une quatrième porte mènerait au même tunnel par une autre
   * marche* (D282 1G).
   *
   * Le trajet d'origine n'est pas touché : `tripId: null` fait de l'envoi un
   * `POST`. *Le garder aurait écrasé le trajet qu'on voulait copier.*
   */
  const republier = useCallback((trajet: Record<string, unknown>) => {
    const reprise = republicationDuTrajet(trajet);
    remplacerLeBrouillon(reprise.brouillon);
    router.push(reprise.route);
  }, []);

  const confirmer = useCallback(
    (titre: string, corps: string, confirmer: string, action: () => void) => {
      Alert.alert(titre, corps, [
        { text: t('keep'), style: 'cancel' },
        { text: confirmer, style: 'destructive', onPress: action },
      ]);
    },
    [t]
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.column} edges={['left', 'right']}>
        <View
          style={[
            styles.header,
            { borderBottomColor: theme.backgroundElement, paddingTop: topInset + Spacing.two },
          ]}>
          <BackButton label={t('back')} />
          <ThemedText type="subtitle">
            {t('title')}
          </ThemedText>
        </View>

        {bruts === null ? (
          <View style={styles.centre}>
            <ActivityIndicator color={Brand.mango} />
          </View>
        ) : trajets.length === 0 ? (
          <View style={styles.centre}>
            <ThemedText type="subtitle">{t('emptyTitle')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('emptyBody')}
            </ThemedText>
            <BoutonPrincipal
              libelle={t('emptyCta')}
              onPressAction={() => router.push('/publish-trip')}
            />
          </View>
        ) : (
          <>
            {/* HORS du défilement : le filtre doit rester sous le pouce quand la
                liste est longue — c'est le cas qui le justifie (D150 0A). */}
            <FiltreDeSections
              segments={SECTIONS.map((nom) => ({
                section: nom,
                libelle: t(`sections.${nom}`),
                compte: compterLaSection(nom),
              }))}
              courant={section}
              onChangeAction={setChoisie}
              nomAccessible={t('filterLabel')}
              formaterLeCompte={(libelle, compte) =>
                t('sectionWithCount', { section: libelle, count: compte })
              }
            />
            <ScrollView contentContainerStyle={styles.liste}>
              {visibles.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                  {t('sectionEmpty')}
                </ThemedText>
              ) : (
                /* `retrait={0}` : une rangée de trajet n'a pas de carré d'icône
                   en tête, donc son séparateur part du bord du contenu. */
                <BlocDeReglages retrait={0}>
                  {visibles.map((trajet) => (
                    <Carte key={trajet.id} trajet={trajet} />
                  ))}
                </BlocDeReglages>
              )}
            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </ThemedView>
  );

  function Carte({ trajet }: { trajet: TrajetDeLaListe }) {
    const enAvant = actionMiseEnAvant(trajet);
    const habillage = habillageDuTon(tonDuTrajet(trajet.statut), sombre);
    const enCours = occupe === trajet.id;
    const brut = (bruts ?? []).find((t) => t.id === trajet.id) ?? {};
    /* Les `TICKET_PROOF` de CE trajet, lus dans l'objet du serveur. */
    const billets = billetsDuTrajet(brut);

    const route =
      trajet.depart.length > 0 && trajet.arrivee.length > 0
        ? t('route', {
            from: libelleVilleEtPays(trajet.depart, paysDe(trajet.paysDepart, locale)),
            to: libelleVilleEtPays(trajet.arrivee, paysDe(trajet.paysArrivee, locale)),
          })
        : t('noRoute');

    const quand =
      trajet.dateDepart === null
        ? t('noDate')
        : `${formatDayMonth(new Date(`${trajet.dateDepart}T12:00:00`), locale)}${
            trajet.heureDepart.length > 0 ? ` · ${trajet.heureDepart}` : ''
          }`;

    return (
      <View style={styles.carte}>
        <View style={styles.enTete}>
          {/* D133 — DEUX lignes depuis que le pays est là. Vu à l'écran :
              « Bruxelles, Belgique → Kinshasa, C… » — un corridor tronqué ne
              dit plus où va le colis, et c'est précisément ce que le pays
              venait ajouter. La carte grandit d'une ligne quand il le faut ;
              elle n'en perd aucune quand le pays manque. */}
          <ThemedText type="smallBold" style={styles.route} numberOfLines={2}>
            {route}
          </ThemedText>
          {/* D133 — le statut se voit avant d'être lu : le ton vient de
              `lib/ton-du-statut.ts`, miroir de `STATUS_CONFIG` du site. Le mot
              reste (WCAG 1.4.1 : la couleur ne porte jamais seule). */}
          <View style={[styles.badge, { backgroundColor: habillage.fond }]}>
            <ThemedText type="small" style={{ color: habillage.encre }}>
              {t(`status.${trajet.statut}`)}
            </ThemedText>
          </View>
        </View>

        <ThemedText type="small" themeColor="textSecondary">
          {quand}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {trajet.prixParKiloCents === null || trajet.capaciteKg === null
            ? t('offerMissing')
            : t('offer', {
                price: formatPerKg(trajet.prixParKiloCents / 100, tag),
                capacity: trajet.capaciteKg,
              })}
        </ThemedText>

        {/* D129 — UN REFUS DIT POURQUOI, CE QU'IL COÛTE, ET COMMENT EN SORTIR.
            L'état du billet est la SYNTHÈSE du serveur, et le motif ne l'accompagne
            que lorsqu'elle vaut « rejeté » : un billet redéposé rend le rejet caduc,
            et c'est le serveur qui le sait (D129 1A). Le bouton vit DANS le bloc,
            pas dans la rangée du cycle de vie : une action se lit à côté de la
            phrase qui la motive, et `actionMiseEnAvant` garde sa règle. */}
        {trajet.billet === 'REJECTED' ? (
          <View style={[styles.refus, { borderColor: Brand.mango }]}>
            <ThemedText type="smallBold">{t('ticket.refusedTitle')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {trajet.motifDuRefus === null
                ? t('ticket.rejectionUnknown')
                : t(`ticket.rejection.${trajet.motifDuRefus}`)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('ticket.consequence')}
            </ThemedText>
            {erreurDuBillet !== null ? (
              <ThemedText type="small" style={{ color: Brand.mango }}>
                {t(`ticket.error${erreurDuBillet}`, { max: PHOTO_MAX_MB })}
              </ThemedText>
            ) : null}
            <Bouton
              label={envoiDuBillet ? t('ticket.sending') : t('ticket.resubmit')}
              principal
              onPressAction={() => void redeposerLeBillet(trajet)}
            />
          </View>
        ) : null}

        {/* R32.3 (D292) — **LES BILLETS DÉPOSÉS, ET LE DROIT DE LES RETIRER.**
            Un billet porte un nom, un numéro, un trajet : c'est une pièce
            personnelle, et le téléphone savait la déposer sans jamais la
            retirer. Le bloc vit ICI, dans la même famille que le refus et son
            redépôt : *une action se lit à côté de la chose sur laquelle elle
            porte*, et `actionMiseEnAvant` garde sa règle d'UNE action par carte
            (D282 1H) — la rangée du cycle de vie n'est pas touchée.

            Les documents ARRIVAIENT DÉJÀ : `brut` est l'objet du serveur, non
            projeté. *Un geste absent n'est pas une donnée perdue.* */}
        {offreDeRetrait(billets) ? (
          <View style={[styles.billets, { borderColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">{t('ticket.removeSection')}</ThemedText>
            {billets.map((billet, rang) => (
              <View key={billet.id} style={styles.billetRangee}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.billetNom}>
                  {t('ticket.removeItem', {
                    rang: rang + 1,
                    etat:
                      billet.etat === null
                        ? t('ticket.stateUnknown')
                        : t(`ticket.state.${billet.etat}`),
                  })}
                </ThemedText>
                {retraitEnVol === billet.id ? (
                  <ActivityIndicator size="small" color={Brand.mango} />
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('ticket.removeAccessible', { rang: rang + 1 })}
                    onPress={() => retirerCeBillet(trajet.id, billet, billets)}
                    style={({ pressed }) => [styles.billetRetirer, pressed && styles.pressee]}>
                    <ThemedText type="smallBold" style={{ color: Brand.mango }}>
                      {t('ticket.removeConfirm')}
                    </ThemedText>
                  </Pressable>
                )}
              </View>
            ))}
            {erreurDuRetrait !== null ? (
              <ThemedText type="small" style={{ color: Brand.mango }}>
                {erreurDuRetrait}
              </ThemedText>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {enCours ? <ActivityIndicator size="small" color={Brand.mango} /> : null}

          {enAvant === 'continuer' && !enCours ? (
            <Bouton label={t('actions.continuer')} principal onPressAction={() => reprendre(brut)} />
          ) : null}
          {enAvant === 'pause' && !enCours ? (
            <Bouton
              label={t('actions.pause')}
              principal
              onPressAction={() => void agir(trajet, () => mettreEnPause(trajet.id))}
            />
          ) : null}
          {enAvant === 'remettre' && !enCours ? (
            <Bouton
              label={t('actions.remettre')}
              principal
              onPressAction={() => void agir(trajet, () => remettreEnLigne(trajet.id))}
            />
          ) : null}
          {enAvant === 'restaurer' && !enCours ? (
            <Bouton
              label={t('actions.restaurer')}
              principal
              onPressAction={() => void agir(trajet, () => restaurerLeTrajet(trajet.id))}
            />
          ) : null}

          {/* **R25.3 / D282 — « Gérer », en action SECONDE.** Jamais sur un
              brouillon (« Continuer » est déjà ce geste), et seulement si le
              serveur autorise `edit` : un trajet réservé est intouchable, et
              l'offrir ferait tomber le refus après dix écrans re-remplis. */}
          {offreDeGestion(trajet) && !enCours ? (
            <Bouton label={t('actions.gerer')} onPressAction={() => reprendre(brut)} />
          ) : null}

          {/* **R32.4 / D294 — « Republier », sur les trajets du PASSÉ.**
              Le serveur autorise `duplicate` depuis tous les statuts, mais une
              carte « en ligne » porte déjà quatre boutons : l'offre lit donc la
              SECTION, la règle partagée à l'octet avec le site (D238).
              *Republier est le geste d'un trajet qui appartient au passé ; un
              trajet à venir a besoin d'être géré, pas republié.*

              Et le site « duplique » en perdant 22 champs sur 52 — prix,
              capacité, familles, lieux de rendez-vous. Ici c'est
              `brouillonDepuisLeTrajet` qui relit, donc **tout** revient. */}
          {offreDeRepublication(trajet, maintenant) && !enCours ? (
            <Bouton label={t('actions.republier')} onPressAction={() => republier(brut)} />
          ) : null}

          {/* Les gestes qui DÉFONT : en second, et confirmés. */}
          {peut(trajet, 'viewPublic') && !enCours ? (
            <Bouton
              label={t('actions.voir')}
              onPressAction={() =>
                router.push({ pathname: '/trip/[id]', params: { id: trajet.id } })
              }
            />
          ) : null}
          {peut(trajet, 'cancel') && !enCours ? (
            <Bouton
              label={t('actions.annuler')}
              onPressAction={() =>
                confirmer(
                  t('confirmCancelTitle'),
                  t('confirmCancelBody'),
                  t('confirmCancelOk'),
                  () => void agir(trajet, () => annulerLeTrajet(trajet.id))
                )
              }
            />
          ) : null}
          {peut(trajet, 'delete') && trajet.statut === 'DRAFT' && !enCours ? (
            <Bouton
              label={t('actions.supprimer')}
              onPressAction={() =>
                confirmer(
                  t('confirmDeleteTitle'),
                  t('confirmDeleteBody'),
                  t('confirmDeleteOk'),
                  () =>
                    void agir(trajet, async () => {
                      await supprimerLeBrouillon(trajet.id);
                    })
                )
              }
            />
          ) : null}
        </View>
      </View>
    );
  }

  function Bouton({
    label,
    principal,
    onPressAction,
  }: {
    label: string;
    principal?: boolean;
    onPressAction: () => void;
  }) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPressAction}
        style={({ pressed }) => [
          styles.bouton,
          {
            borderColor: principal ? Brand.mango : theme.backgroundElement,
            backgroundColor: principal ? theme.backgroundElement : 'transparent',
            opacity: pressed ? 0.7 : 1,
          },
        ]}>
        <ThemedText type={principal ? 'smallBold' : 'small'} themeColor={principal ? undefined : 'textSecondary'}>
          {label}
        </ThemedText>
      </Pressable>
    );
  }
}

export default function MesTrajetsScreen() {
  return (
    // Écran POUSSÉ derrière la porte : il lui passe sa sortie (D104).
    <IdentityGate destination="activity" onDismiss={() => revenir()}>
      <MesTrajetsContent />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  column: {
    flex: 1,
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    // **D207 — LA BARRE S'ALIGNE SUR SA PROPRE LISTE.** Elle était à
    // `Spacing.three` (12 pt) quand `liste` est à `Spacing.four` (24) : le
    // chevron partait 12 pt plus à gauche que chaque carte sous lui. C'est
    // le défaut de D110 — l'en-tête dans le camp le plus serré — transposé
    // au téléphone. L'écart au titre vient du gabarit, plus d'un nombre local.
    gap: ECART_RETOUR_TITRE,
    paddingHorizontal: GOUTTIERE,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.five,
  },
  centreTexte: { textAlign: 'center' },
  liste: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
  // D150 1G — PLUS DE BORDURE NI DE RAYON : c'est le bloc groupé qui les porte,
  // une seule fois pour toute la section, avec ses séparateurs en retrait. Une
  // carte dans un bloc donnerait deux cadres imbriqués.
  carte: {
    paddingVertical: Spacing.three,
    gap: Spacing.one,
  },
  enTete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  /**
   * D129 — le bloc du refus. Encadré mangue plutôt que fond rouge : il
   * APPELLE un geste, il n'annonce pas une panne (le trajet est toujours en
   * ligne). Marge haute pour qu'il ne se lise pas comme la suite de l'offre.
   */
  refus: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    marginTop: Spacing.two,
    gap: Spacing.one,
  },
  /* R32.3 — le bloc des billets, même grammaire que celui du refus : un filet,
     de l'air, aucune boîte pleine. */
  billets: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  billetRangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  billetNom: { flex: 1, minWidth: 0 },
  billetRetirer: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.two },
  pressee: { opacity: 0.6 },
  route: {
    flex: 1,
    minWidth: 0,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  bouton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
    justifyContent: 'center',
  },
});
