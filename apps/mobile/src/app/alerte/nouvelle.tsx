/**
 * alerte/nouvelle.tsx — CRÉER UNE ALERTE DE TRAJET depuis le téléphone (D197)
 * ===========================================================================
 * **CE QUI MANQUAIT N'ÉTAIT PAS UNE FONCTION DU SERVEUR, C'ÉTAIT UNE PORTE.**
 *
 * L'onglet Favoris → Alertes affichait « Aucune alerte — Crée une alerte pour
 * être prévenu dès qu'un Voyageur part sur ton trajet. » avec **aucun bouton**,
 * et `favorite.api.ts` ne savait que lister, basculer l'e-mail et supprimer.
 * Le serveur, lui, expose `POST /saved-routes` depuis la première version.
 * *Une phrase à l'impératif dans un état vide est une promesse ; sans porte,
 * c'est un mensonge* — et c'est le défaut (0A) du lot.
 *
 * ── POURQUOI UN ÉCRAN POUSSÉ, ET NON UNE FEUILLE ────────────────────────────
 * Le site ouvre un modal. Un modal sur un téléphone, avec deux champs de ville
 * qui ouvrent eux-mêmes une page plein écran, empile deux couches de
 * présentation : on ne sait plus quel geste referme quoi. Les deux villes se
 * choisissent donc dans de VRAIES pages poussées, comme partout ailleurs dans
 * l'app (recherche, publication) — *mobile full natif, jamais le site.*
 *
 * Conséquence directe : une page poussée ne RETOURNE pas de valeur. D'où le
 * brouillon en mémoire de processus (`lib/alerte-brouillon.ts`), même motif que
 * `search-draft.ts`.
 *
 * ── CE QUE CET ÉCRAN NE DÉCIDE PAS ──────────────────────────────────────────
 * Ni la fenêtre d'un choix de période (`fenetreDuChoix`), ni ce qui refuse la
 * création (`refusDeLAlerte`), ni l'horizon des dates (`bornesDesDates`) : les
 * quatre vivent dans `@packages/alertes/periode`, partagées avec le site.
 * *Une projection peut différer d'un front à l'autre ; une règle non* (D180).
 *
 * Et il ne décide d'aucune limite : les vingt alertes actives, le doublon de
 * trajet et la validité du contenu sont tenus par le serveur, qui répond
 * `ROUTE_ALERT_LIMIT`, `ROUTE_ALERT_DUPLICATE` et `ROUTE_ALERT_INVALID`. Les
 * trois sont NOMMÉS ici pour que le membre lise une phrase de Yamba, jamais un
 * identifiant technique (D83).
 */
import { router } from 'expo-router';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';
import {
  bornesDesDates,
  CHOIX_DE_PERIODE,
  type ChoixDePeriode,
  fenetreDuChoix,
  ouvertureDesDates,
  refusDeLAlerte,
} from '@packages/alertes/periode';

import { BackButton } from '@/components/back-button';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { InterrupteurDeReglage } from '@/components/reglages/interrupteur-de-reglage';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { SelecteurDeDate } from '@/components/reglages/selecteur-de-date';
import { SelecteurDeReglage } from '@/components/reglages/selecteur-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import {
  ecrireDansLeBrouillon,
  lireLeBrouillon,
  sAbonnerAuBrouillon,
  viderLeBrouillon,
} from '@/lib/alerte-brouillon';
import { ApiError } from '@/lib/api/client';
import { creerUneAlerte } from '@/lib/api/favorite.api';
import { formatDayMonthYear } from '@/lib/trip-format';
import { revenir } from '@/lib/revenir';

const RETOUR = '/(tabs)/favorites';

/**
 * Les refus du serveur qui ont une phrase à nous. Tout le reste tombe sur le
 * message générique : *un code inconnu montré tel quel fait lire un
 * identifiant technique au membre* (D83).
 */
const REFUS_DU_SERVEUR = ['ROUTE_ALERT_LIMIT', 'ROUTE_ALERT_DUPLICATE', 'ROUTE_ALERT_INVALID'] as const;
type RefusDuServeur = (typeof REFUS_DU_SERVEUR)[number];

function estUnRefusConnu(code: unknown): code is RefusDuServeur {
  return typeof code === 'string' && (REFUS_DU_SERVEUR as readonly string[]).includes(code);
}

/** `YYYY-MM-DD` → l'instant ISO que le contrat attend, ou `null`. */
function isoComplet(jour: string | null): string | null {
  if (jour === null) return null;
  const d = new Date(`${jour}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export default function NouvelleAlerteScreen() {
  const t = useTranslations('favorites');
  const locale = useLocale() as SupportedLocale;

  const brouillon = useSyncExternalStore(sAbonnerAuBrouillon, lireLeBrouillon, lireLeBrouillon);
  const [geste, setGeste] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  /**
   * **L'horloge est lue UNE fois par montage**, pas à chaque rendu : les
   * bornes du sélecteur et la fenêtre envoyée doivent venir du même instant,
   * sinon une alerte créée à minuit pile pourrait porter deux « demain »
   * différents.
   */
  const maintenant = useMemo(() => new Date(), []);
  const bornes = useMemo(() => bornesDesDates(maintenant), [maintenant]);
  const ouverture = useMemo(() => ouvertureDesDates(maintenant), [maintenant]);

  const personnalisee = brouillon.periode === 'personnalisee';

  /** Les dates réellement envoyées : celles du choix, ou celles du membre. */
  const fenetre = personnalisee
    ? { debut: isoComplet(brouillon.debutChoisi), fin: isoComplet(brouillon.finChoisie) }
    : fenetreDuChoix(brouillon.periode, maintenant);

  const refus = refusDeLAlerte({
    depart: brouillon.depart,
    arrivee: brouillon.arrivee,
    choix: brouillon.periode,
    debut: fenetre.debut,
    fin: fenetre.fin,
  });

  const creer = useCallback(async () => {
    if (refus !== null || brouillon.depart === null || brouillon.arrivee === null) return;
    setGeste(true);
    setMessage(null);
    try {
      await creerUneAlerte({
        depart: brouillon.depart,
        arrivee: brouillon.arrivee,
        debut: fenetre.debut,
        fin: fenetre.fin,
        villesProches: brouillon.villesProches,
        parEmail: brouillon.parEmail,
      });
      /**
       * Le brouillon part AVEC la réussite, jamais avant : un échec doit
       * laisser la saisie en place — *on ne fait pas payer au membre une
       * deuxième saisie pour une panne de réseau.*
       */
      viderLeBrouillon();
      revenir(RETOUR);
    } catch (erreur) {
      const code = erreur instanceof ApiError ? erreur.code : null;
      setMessage(
        estUnRefusConnu(code)
          ? t(`wishes.creer.refus.${code}`)
          : t('wishes.creer.refus.inconnu')
      );
    } finally {
      setGeste(false);
    }
  }, [brouillon, fenetre.debut, fenetre.fin, refus, t]);

  const choix = useMemo(
    () =>
      CHOIX_DE_PERIODE.map((valeur) => ({
        valeur,
        libelle: t(`wishes.creer.periodes.${valeur}`),
      })),
    [t]
  );

  /**
   * Ce qui s'écrit à droite d'une rangée de ville : **la ville SEULE**.
   *
   * **D204 — j'y mettais « ville, pays », et c'était le prochain cas du
   * défaut que ce lot corrige.** Le raisonnement était bon — « Paris » seul
   * ne dit pas lequel des quatre Paris — mais la conclusion violait la règle
   * du dépôt : *une valeur de rangée est COURTE* (seize caractères, D154).
   * « Pointe-Noire, République du Congo » en fait **trente-trois**, et aurait
   * tronqué le libellé « Départ » exactement comme l'adresse du support
   * tronquait « Contacter le support ».
   *
   * Le défaut n'était pas encore visible parce que la capture montrait l'état
   * vide (« À choisir »). *C'est ce qu'un balayage attrape et qu'une capture
   * ne montre pas.*
   *
   * Le pays reste nécessaire — il décide de l'appariement — mais il se lit
   * sous le bloc, avec le reste de l'explication : le membre a choisi sa ville
   * dans une liste qui affichait déjà le pays.
   */
  const libelleDuLieu = (cible: 'depart' | 'arrivee'): string => {
    const lieu = brouillon[cible];
    return lieu === null ? t('wishes.creer.aChoisir') : lieu.ville;
  };

  /** Le trajet choisi, en toutes lettres, sous le bloc — pays compris. */
  const trajetChoisi = (): string => {
    const nomme = (cible: 'depart' | 'arrivee'): string | null => {
      const lieu = brouillon[cible];
      if (lieu === null) return null;
      return lieu.pays === null ? lieu.ville : `${lieu.ville}, ${lieu.pays}`;
    };
    const d = nomme('depart');
    const a = nomme('arrivee');
    return d !== null && a !== null ? `${d} → ${a}` : '';
  };

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
          {/* La rangée d'en-tête est EN HAUT et à part — la grammaire des dix
              autres écrans poussés de l'app (D125 1A). */}
          <View style={styles.entete}>
            <BackButton label={t('wishes.creer.retour')} repli={RETOUR} />
          </View>

          <ThemedText type="title" style={styles.titre}>
            {t('wishes.creer.titre')}
          </ThemedText>

          <View style={styles.blocs}>
            <BlocDeReglages
              titre={t('wishes.creer.trajetTitre')}
              pied={
                trajetChoisi().length > 0
                  ? `${trajetChoisi()} · ${t('wishes.creer.trajetAide')}`
                  : t('wishes.creer.trajetAide')
              }>
              <RangeeDeReglage
                icone="lieu"
                libelle={t('wishes.creer.depart')}
                valeur={libelleDuLieu('depart')}
                onPressAction={() => router.push('/alerte/ville?champ=depart')}
              />
              <RangeeDeReglage
                icone="lieu"
                libelle={t('wishes.creer.arrivee')}
                valeur={libelleDuLieu('arrivee')}
                onPressAction={() => router.push('/alerte/ville?champ=arrivee')}
              />
            </BlocDeReglages>

            <BlocDeReglages titre={t('wishes.creer.periodeTitre')} pied={t('wishes.creer.periodeAide')}>
              <SelecteurDeReglage<ChoixDePeriode>
                icone="calendrier"
                libelle={t('wishes.creer.periode')}
                choix={choix}
                valeur={brouillon.periode}
                onChangeAction={(periode) => ecrireDansLeBrouillon({ periode })}
              />
              {/* Les deux bornes n'apparaissent QUE pour « personnalisée ».
                  Les montrer grisées sous « 3 mois » afficherait deux dates
                  que rien n'envoie — un contrôle qui ne s'applique pas
                  (D99 3C). */}
              {personnalisee ? (
                <>
                  <SelecteurDeDate
                    icone="calendrier"
                    libelle={t('wishes.creer.du')}
                    valeur={brouillon.debutChoisi}
                    onChangeAction={(iso) => ecrireDansLeBrouillon({ debutChoisi: iso })}
                    bornes={bornes}
                    ouverture={ouverture}
                    libelleVide={t('wishes.creer.aChoisir')}
                    langue={locale}
                  />
                  <SelecteurDeDate
                    icone="calendrier"
                    libelle={t('wishes.creer.au')}
                    valeur={brouillon.finChoisie}
                    onChangeAction={(iso) => ecrireDansLeBrouillon({ finChoisie: iso })}
                    bornes={bornes}
                    ouverture={ouverture}
                    libelleVide={t('wishes.creer.aChoisir')}
                    langue={locale}
                  />
                </>
              ) : null}
            </BlocDeReglages>

            <BlocDeReglages
              titre={t('wishes.creer.alerteTitre')}
              pied={t('wishes.creer.alerteAide')}>
              <RangeeDeReglage
                icone="courriel"
                libelle={t('wishes.creer.parEmail')}
                controle={
                  <InterrupteurDeReglage
                    valeur={brouillon.parEmail}
                    onChangeAction={(parEmail) => ecrireDansLeBrouillon({ parEmail })}
                    nomAccessible={t('wishes.creer.parEmail')}
                  />
                }
              />
              <RangeeDeReglage
                icone="lieu"
                libelle={t('wishes.creer.villesProches')}
                controle={
                  <InterrupteurDeReglage
                    valeur={brouillon.villesProches}
                    onChangeAction={(villesProches) => ecrireDansLeBrouillon({ villesProches })}
                    nomAccessible={t('wishes.creer.villesProches')}
                  />
                }
              />
            </BlocDeReglages>
          </View>

          {/**
           * **CE QUI MANQUE SE LIT, le bouton ne se grise pas.**
           *
           * A209 : pas de bouton désactivé dans cette app. Un bouton éteint
           * n'explique rien — le membre ne sait pas s'il manque une ville ou
           * une date. La phrase le dit, et `accessibilityLiveRegion` la fait
           * entendre quand elle apparaît.
           */}
          {refus !== null || message !== null ? (
            <ThemedText
              type="smallBold"
              accessibilityLiveRegion="polite"
              style={styles.message}>
              {message ?? t(`wishes.creer.manque.${refus}`)}
            </ThemedText>
          ) : null}

          {/* Le bouton n'est rendu QUE lorsque le geste est possible — la même
              règle que les écrans de colis (A209) : *on n'offre pas un geste
              pour le refuser ensuite.* */}
          {refus === null ? (
            <Pressable
              onPress={() => void creer()}
              disabled={geste}
              accessibilityRole="button"
              accessibilityState={{ busy: geste, disabled: geste }}
              accessibilityLabel={t('wishes.creer.valider')}
              style={({ pressed }) => [
                styles.valider,
                { backgroundColor: Brand.mango },
                (pressed || geste) && styles.pressee,
              ]}>
              {geste ? (
                <ActivityIndicator size="small" color={Brand.encreSurMangue} />
              ) : (
                <ThemedText type="smallBold" style={styles.validerTexte}>
                  {t('wishes.creer.valider')}
                </ThemedText>
              )}
            </Pressable>
          ) : null}

          {/* Ce que l'alerte couvrira, en clair : la fenêtre est CALCULÉE, et
              une date calculée qu'on n'affiche pas est une date que le membre
              découvre dans sa liste. */}
          {refus === null && fenetre.debut !== null && fenetre.fin !== null ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.resume}>
              {t('wishes.creer.couvre', {
                debut: formatDayMonthYear(fenetre.debut.slice(0, 10), locale),
                fin: formatDayMonthYear(fenetre.fin.slice(0, 10), locale),
              })}
            </ThemedText>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  contenu: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.six,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  entete: { alignSelf: 'flex-start' },
  titre: { marginTop: Spacing.three, marginBottom: Spacing.four },
  blocs: { marginTop: Spacing.two },
  message: { marginTop: Spacing.three, textAlign: 'center' },
  valider: {
    marginTop: Spacing.four,
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** L'encre sur une surface mangue appartient à la MARQUE (D178 lot 2b). */
  validerTexte: { color: Brand.encreSurMangue },
  pressee: { opacity: 0.6 },
  resume: { marginTop: Spacing.three, textAlign: 'center' },
});
