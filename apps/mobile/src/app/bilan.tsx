/**
 * bilan.tsx — « Mon bilan », les deux rôles d'argent (D179 lot 3a)
 * =================================================================
 * **CE QUI MANQUAIT, ET CE QUI EXISTAIT.** `GET /me/wallet` (A83) sert les deux
 * rôles dans une seule réponse depuis longtemps, et aucun client mobile ne
 * l'appelait : le téléphone savait montrer l'état d'un compte de VERSEMENT
 * (`versements.tsx`, D168) et pas ce que ce compte allait recevoir.
 *
 * ── UN ÉCRAN, DEUX SEGMENTS — ÉCART ASSUMÉ AVEC L'ARBORESCENCE PROPOSÉE ─────
 * J'avais listé « Mon bilan » et « Paiements » comme deux rangées de Réglages.
 * Le site, lui, en fait deux ONGLETS d'une seule page (`WalletTab` /
 * `PaymentsTab`), et les deux lisent **le même endpoint**. Deux rangées
 * feraient deux écrans qui interrogent la même chose : *une arborescence plus
 * fine que la donnée crée du trajet pour rien.*
 *
 * ── LE CONTRÔLE SEGMENTÉ EST CELUI DU SYSTÈME ───────────────────────────────
 * `FiltreDeSections` (D150) enveloppe le `SegmentedControl` d'`@expo/ui` :
 * `SwiftUI.Picker` sur iOS, `SingleChoiceSegmentedButtonRow` sur Android. On
 * n'en écrit pas un deuxième — D143, et l'écran Favoris porte déjà ce motif.
 *
 * ── LES TOTAUX VIENNENT DU SERVEUR, ET RIEN N'EST ADDITIONNÉ ICI ────────────
 * Décision 2A d'A83. Ce que l'écran choisit est *lesquels montrer et dans quel
 * ordre* (`lib/bilan.ts`, pur) ; jamais *combien*. Une fiche garde l'absence de
 * toute addition de centimes.
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { FiltreDeSections } from '@/components/activite/filtre-de-sections';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';
import { Brand, ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { ApiError } from '@/lib/api/client';
import { lireMonBilan, type Bilan } from '@/lib/api/bilan.api';
import {
  cleDeLEtat,
  GROUPES_DE_TOTAUX,
  inviterADevenirVoyageur,
  montantLisible,
  TEXTES_DU_ROLE,
  montantDuTotal,
  totauxDuGroupe,
  type GroupeDeTotaux,
  type RoleDuBilan,
} from '@/lib/bilan';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { intlTagFor } from '@/lib/number-format';
import {
  TOUTES_LES_PERIODES,
  estUneAnnee,
  libelleDeLaPeriode,
  periodesAProposer,
} from '@/lib/finances/periodes'; // R42 / D328 — jumeau octet pour octet du site
import { libelleDuCorridor } from '@/lib/ville-et-pays';
import { rangeeQuiDefile } from '@/lib/gabarit-de-page'; // R42 / D328
import { formatLongDate } from '@/lib/trip-format';

export default function BilanScreen() {
  const t = useTranslations('bilan');
  /**
   * R41.13 ③ — les libellés de l'étape bancaire vivent dans `bilan`, et non
   * dans `versements`, pour DEUX raisons mesurées plutôt que choisies.
   *
   * ① `messages/{fr,en}/versements.json` est un **jumeau octet pour octet** du
   * dictionnaire du site (fiche `versements-natifs.spec.ts` ③) : le bloc
   * bancaire n'existe QUE sur le tableau de bord, donc l'y écrire aurait exigé
   * de l'écrire aussi dans un parcours qui ne l'affiche pas. *Une clé ajoutée
   * d'un seul côté d'un jumeau est un écart, même si elle est juste.*
   *
   * ② Le site le range dans `finances.json`, dont `bilan.json` est le jumeau
   * natif — **le même bloc, le même domicile des deux côtés**.
   */
  // `useLocale()` rend une chaîne ; `formatLongDate` veut la langue FERMÉE du
  // contrat (D-1 : la liste des langues n'a qu'un domicile). Le typage force à
  // le dire ici plutôt qu'à l'accepter partout.
  const theme = useTheme();
  const locale = useLocale() as SupportedLocale;
  const tag = intlTagFor(locale);

  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [role, setRole] = useState<RoleDuBilan>('voyageur');
  /**
   * **R42 / D328 — la période.** Le serveur borne les lignes ET les totaux :
   * `sentCents` borné à juillet EST la réponse à « combien j'ai gagné en
   * juillet ». Le natif ne recalcule rien, comme pour tout le reste de cet écran
   * (décision 2A d'A83).
   */
  const [periode, setPeriode] = useState<string>(TOUTES_LES_PERIODES);
  /**
   * **Les pastilles sont une NAVIGATION, les totaux sont la RÉPONSE.** La rangée
   * est donc MÉMORISÉE — elle ne disparaît pas pendant le chargement — là où les
   * montants ne s'affichent jamais tant que la nouvelle période n'est pas
   * revenue. *Garder l'ancienne réponse sous la nouvelle étiquette serait
   * exactement le mensonge qu'on cherche à éviter, et c'est l'écran de l'argent.*
   */
  const [moisConnus, setMoisConnus] = useState<string[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<{ message: string; correlationId: string | null } | null>(
    null
  );

  /**
   * **AU FOCUS, et non au seul montage.** Un versement change d'état pendant
   * qu'on regarde ailleurs : revenir sur cet écran doit relire. C'est la leçon
   * de la recette du 03/12 (`favorites.tsx`), et c'est l'écran de l'argent.
   */
  useFocusEffect(
    useCallback(() => {
      setChargement(true);
      setErreur(null);
      lireMonBilan(periode)
        .then((recu) => {
          setBilan(recu);
          // Les périodes viennent de la projection NON filtrée : la liste ne se
          // referme pas derrière la période choisie.
          const servis = recu.carrier.availablePeriods ?? [];
          const autres = recu.shipper.availablePeriods ?? [];
          const union = [...new Set([...servis, ...autres])];
          if (union.length > 0) setMoisConnus(union);
        })
        .catch((e) =>
          setErreur({
            message: e instanceof ApiError ? e.message : t('erreur.corps'),
            correlationId: e instanceof ApiError ? e.correlationId : null,
          })
        )
        .finally(() => setChargement(false));
    }, [t, periode])
  );

  /**
   * **UN MONTANT ABSENT NE S'AFFICHE PAS — il ne s'écrit ni « 0,00 € » ni
   * « — ».**
   *
   * Écrire zéro dirait au membre qu'il ne touchera rien, ce qui est FAUX quand
   * le montant n'est pas encore arrêté (`lib/bilan.ts`). Et écrire un tiret est
   * le défaut que `fix/recette-affichage` a corrigé en octobre : *un tiret servi
   * comme valeur est une valeur*, et le contrôle i18n de la CI refuse
   * désormais un libellé réduit à « — » — c'est lui qui a tranché ici.
   *
   * La fonction rend donc `null`, et l'écran ne rend aucun texte.
   */
  const argent = useCallback(
    (cents: number | null, devise: string): string | null => {
      const valeur = montantLisible(cents);
      return valeur === null ? null : formatMoneyFromCents(valeur, tag, devise);
    },
    [tag]
  );

  const roleCourant = bilan === null ? null : role === 'voyageur' ? bilan.carrier : bilan.shipper;
  const periodes = periodesAProposer(moisConnus);

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <EnTeteDePage
            retour={t('retour')}
            titre={t('titre')}
          />
          <FiltreDeSections<RoleDuBilan>
            segments={[
              // `compte: 0` : ces segments ne comptent rien, et
              // `afficheLeCompte(0)` est faux — le libellé s'affiche seul.
              { section: 'voyageur', libelle: t('voyageur.segment'), compte: 0 },
              { section: 'expediteur', libelle: t('expediteur.segment'), compte: 0 },
            ]}
            courant={role}
            onChangeAction={setRole}
            nomAccessible={t('roleAccessible')}
            formaterLeCompte={(libelle, compte) => t('compte', { libelle, count: compte })}
          />

          {/* R42 / D328 — le sélecteur de période. Une rangée qui défile plutôt
              qu'un `SegmentedControl` : celui-ci est fait pour deux ou trois
              segments connus d'avance, pas pour une liste de mois qui grandit.
              *Copier le widget de l'autre front est la mauvaise façon d'obtenir
              la parité* (D101) — ici c'est la CONDITION et les MOTS qui sont
              identiques, pas la forme. Elle n'apparaît qu'au-delà d'un choix :
              *une porte qui ne mène qu'à l'endroit où l'on est déjà n'est pas une
              porte* (A205). */}
          {periodes.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.rangeeDePeriodes}
              contentContainerStyle={styles.contenuDesPeriodes}
              accessibilityRole="tablist"
              accessibilityLabel={t('periode.label')}>
              {periodes.map((p) => {
                const actif = p === periode;
                return (
                  <Pressable
                    key={p || 'tout'}
                    onPress={() => setPeriode(p)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: actif }}
                    style={[
                      styles.pastilleDePeriode,
                      {
                        backgroundColor: actif ? theme.text : theme.backgroundElement,
                      },
                    ]}>
                    <ThemedText
                      type={estUneAnnee(p) ? 'smallBold' : 'small'}
                      style={{ color: actif ? theme.background : theme.textSecondary }}>
                      {libelleDeLaPeriode(p, tag, t('periode.all'))}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {chargement && bilan === null ? (
            <ActivityIndicator color={Brand.mango} style={styles.attente} />
          ) : erreur !== null ? (
            <View style={styles.bloc}>
              <ThemedText style={styles.centre}>{erreur.message}</ThemedText>
              {erreur.correlationId !== null ? (
                <ThemedText type="code" themeColor="textSecondary" style={styles.centre}>
                  {erreur.correlationId}
                </ThemedText>
              ) : null}
            </View>
          ) : roleCourant === null ? null : (
            <View style={styles.blocs}>
              {/* ── Les totaux, dans l'ordre ET dans le groupe décidés par le
                     module pur (D210). Deux temps, deux blocs : un titre de
                     groupe est une promesse sur chacune de ses lignes, et un
                     seul titre mentait sur deux rangées de cinq. ───────────── */}
              {GROUPES_DE_TOTAUX.map((groupe: GroupeDeTotaux) => {
                /**
                 * **R43.2 — `null` n'est pas zéro.** Le serveur rend `null` pour
                 * un total qui n'a **pas de sens** dans la période choisie
                 * (« ce mois » dans « juillet 2026 », D328 1D) ; il rend **zéro**
                 * pour un total qui en a un et qui vaut zéro. L'ancien `?? 0`
                 * écrasait les deux, et l'iPhone affichait « Versé ce mois-ci —
                 * 0,00 € » sous une période. *Un repli qui remplace une absence
                 * par une valeur est un mensonge poli.*
                 */
                const totaux = totauxDuGroupe(role, groupe).filter(
                  (total) => montantDuTotal(roleCourant, total.champ) !== null
                );
                // Un groupe vide n'a pas de titre orphelin (D100 6A) — et il
                // peut le devenir par la période, pas seulement par le rôle.
                if (totaux.length === 0) return null;
                return (
                  <BlocDeReglages
                    key={groupe}
                    titre={t(TEXTES_DU_ROLE[role][`${groupe}Titre`])}
                    pied={t(TEXTES_DU_ROLE[role][`${groupe}Aide`])}>
                    {totaux.map((total) => (
                      <RangeeDeReglage
                        key={total.champ}
                        icone={total.icone}
                        libelle={t(total.cle)}
                        valeur={
                          argent(montantDuTotal(roleCourant, total.champ), roleCourant.currencyCode) ??
                          undefined
                        }
                      />
                    ))}
                  </BlocDeReglages>
                );
              })}

              {/* ── R41.13 ③ — L'ÉTAPE QUE « ENVOYÉ » NE SAVAIT PAS DIRE ──
                  `SENT` s'arrête au solde Stripe du Voyageur ; le virement vers
                  SA banque était invisible, et Yamba ne pouvait même pas
                  l'apprendre. Le bloc est au niveau du bilan, jamais par ligne :
                  *Stripe agrège* les virements vers la banque. L'état est DÉRIVÉ
                  côté serveur — ici on traduit une clé, on ne recompose rien. */}
              {role === 'voyageur' && bilan!.carrier.bank ? (
                <BlocDeReglages titre={t('banque.title')}>
                  <RangeeDeReglage
                    icone="banque"
                    libelle={t(`banque.${bilan!.carrier.bank.state}`)}
                    valeur={
                      bilan!.carrier.bank.last4
                        ? t('banque.last4', { last4: bilan!.carrier.bank.last4 })
                        : undefined
                    }
                  />
                </BlocDeReglages>
              ) : null}

              {/* ── L'invitation, pour qui n'a jamais rien transporté ───── */}
              {role === 'voyageur' && inviterADevenirVoyageur(bilan!.carrier) ? (
                <BlocDeReglages titre={t('voyageur.inviteTitre')} pied={t('voyageur.inviteAide')}>
                  <RangeeDeReglage
                    icone="avion"
                    libelle={t('voyageur.inviteAction')}
                    onPressAction={() => router.push('/versements')}
                  />
                </BlocDeReglages>
              ) : null}

              {/* ── Les lignes ──────────────────────────────────────────── */}
              {/* R42 / D328 — « rien du tout » et « rien CE mois-là » ne sont pas
                  le même vide : une liste vide se lit « tu n'as rien gagné ». Le
                  sélecteur ne propose que des mois qui ont une ligne, donc le cas
                  est rare — *mais un cas rare non traité est un cas traité par
                  hasard.* */}
              {roleCourant.items.length === 0 ? (
                periode === TOUTES_LES_PERIODES ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.vide}>
                    {t(TEXTES_DU_ROLE[role].aucuneLigne)}
                  </ThemedText>
                ) : (
                  <View style={styles.bloc}>
                    <ThemedText type="smallBold" style={styles.centre}>
                      {t('periode.noneTitle')}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.centre}>
                      {t('periode.none')}
                    </ThemedText>
                  </View>
                )
              ) : (
                <BlocDeReglages titre={t(TEXTES_DU_ROLE[role].lignesTitre)}>
                  {roleCourant.items.map((ligne) => (
                    <Pressable
                      key={ligne.bookingId}
                      onPress={() =>
                        router.push({ pathname: '/deal/[id]', params: { id: ligne.bookingId } })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={t(cleDeLEtat(role, ligne.state))}
                      style={styles.ligne}>
                      <View style={styles.ligneTexte}>
                        <ThemedText type="smallBold">
                          {libelleDuCorridor(
                            { ville: ligne.corridor.originCity, pays: '' },
                            { ville: ligne.corridor.destinationCity, pays: '' }
                          )}
                        </ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {t(cleDeLEtat(role, ligne.state))}
                          {ligne.date !== null ? ` · ${formatLongDate(ligne.date, locale)}` : ''}
                        </ThemedText>
                      </View>
                      {/* Pas de montant ⇒ pas de texte : voir `argent`. */}
                      {argent(ligne.amountCents, ligne.currencyCode) !== null ? (
                        <ThemedText type="smallBold">
                          {argent(ligne.amountCents, ligne.currencyCode)}
                        </ThemedText>
                      ) : null}
                    </Pressable>
                  ))}
                </BlocDeReglages>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

/** D206 — les deux moitiés de la rangée pleine largeur, prises ensemble. */
const RANGEE = rangeeQuiDefile();

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  /**
   * **D201 — LA GOUTTIÈRE EST SUR LE CONTENEUR, plus sur chaque enfant.**
   *
   * Cet écran la posait enfant par enfant (`entete`, `titre`…) et les
   * `BlocDeReglages` n'en recevaient AUCUNE : leur fond touchait le bord de
   * l'écran pendant que le titre au-dessus était rentré de 24 px. Il
   * réservait aussi `ReserveBasse` — la hauteur de la barre d'onglets, qu'un
   * écran POUSSÉ n'a pas. *Les deux marques du même geste : il a été commencé
   * en copiant un écran d'onglet.*
   */
  contenu: { ...ContenuDePagePoussee },
  attente: { marginTop: Spacing.six },
  // R42 / D328 — la rangée de périodes : elle DÉFILE, parce que la liste des
  // mois grandit. Le gabarit vient du dépôt (`rangeeQuiDefile`), pas d'une
  // marge inventée ici.
  rangeeDePeriodes: { ...RANGEE.conteneur, flexGrow: 0, marginBottom: Spacing.three },
  contenuDesPeriodes: { ...RANGEE.contenu, gap: Spacing.two, alignItems: 'center' },
  pastilleDePeriode: {
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    minHeight: 36,
    justifyContent: 'center',
  },
  bloc: { padding: Spacing.four, gap: Spacing.two },
  blocs: { gap: Spacing.four, paddingTop: Spacing.four },
  centre: { textAlign: 'center' },
  vide: {},
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    // 44 pt de cible, comme partout (Apple HIG, D105/D101).
    minHeight: 44,
    paddingVertical: Spacing.two,
  },
  ligneTexte: { flex: 1, gap: 2 },
});
