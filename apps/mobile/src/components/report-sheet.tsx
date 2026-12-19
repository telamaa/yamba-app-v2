/**
 * report-sheet.tsx — signaler une annonce (ou, demain, un membre). D68.
 * ======================================================================
 * Une feuille native plutôt qu'une page : signaler est une parenthèse, on
 * revient toujours à ce qu'on regardait. Le geste est court — un motif, deux
 * phrases facultatives, envoyer.
 *
 * Trois états dans la même feuille : la PORTE d'identité pour un visiteur
 * (motif A58/A63 — un signalement est toujours signé), le FORMULAIRE, puis
 * l'ACCUSÉ de réception. Les trois évitent une navigation : on n'envoie
 * personne ailleurs pour une action de dix secondes.
 *
 * Les motifs viennent de la liste FERMÉE du contrat (SIG-01) ; le serveur
 * refuse tout motif hors liste, et ses refus parlent par `details.code`
 * (`OWN_TARGET`, doublon 409, cible invisible 404) — on les traduit, on ne
 * les invente pas.
 *
 * D245 — « OU, DEMAIN, UN MEMBRE » : C'ÉTAIT AUJOURD'HUI.
 * ------------------------------------------------------
 * L'en-tête de ce fichier promettait un membre depuis D68, `report.api.ts`
 * déclarait `'USER'`, le contrat servait quatre motifs pour cette cible et
 * `report.title.USER` était traduit dans les deux langues. La feuille n'était
 * montée que sur la page d'un trajet. Elle l'est maintenant aussi sur celle
 * d'un membre.
 *
 * Et l'accusé de réception offre alors un SECOND geste — bloquer — **sans le
 * confondre avec le premier** : signaler est une voix dans une file de
 * modération, bloquer est un état privé qui ne compte dans aucun seuil
 * (BLO-05). Deux appels, deux effets, une phrase qui le dit. *Un bouton qui
 * fait deux choses à la fois empêche d'en défaire une seule.*
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslations } from 'use-intl';

import { avecOpacite, MANGUE } from '@/lib/couleurs';
import { ThemedText } from '@/components/themed-text';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import {
  createReport,
  REPORT_REASONS_BY_TARGET,
  type ReportReason,
  type ReportTargetType,
} from '@/lib/api/report.api';
import { useSession } from '@/lib/session-context';

const DETAILS_MAX = 500;

type Props = {
  visible: boolean;
  targetType: ReportTargetType;
  targetRef: string;
  onCloseAction: () => void;
  /**
   * D245 — proposé sur l'accusé de réception d'un signalement de MEMBRE, et
   * seulement si le blocage n'est pas déjà posé. Absent = pas de second geste.
   */
  onBloquerAussiAction?: () => void;
};

export function ReportSheet({ visible, targetType, targetRef, onCloseAction, onBloquerAussiAction }: Props) {
  const t = useTranslations('tripDetail');
  const tBlocage = useTranslations('blocage');
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { status } = useSession();

  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = useCallback(() => {
    onCloseAction();
    // Remise à zéro APRÈS la fermeture : rouvrir la feuille repart propre,
    // sans qu'on voie le formulaire se vider pendant l'animation.
    setTimeout(() => {
      setReason(null);
      setDetails('');
      setSent(false);
      setError(null);
    }, 250);
  }, [onCloseAction]);

  const submit = useCallback(async () => {
    if (reason === null || sending) return;
    setSending(true);
    setError(null);
    try {
      await createReport({
        targetType,
        targetRef,
        reason,
        ...(details.trim().length > 0 ? { details: details.trim() } : {}),
      });
      setSent(true);
    } catch (err) {
      // `httpStatus`, pas `status` : le statut de SESSION porte déjà ce nom
      // dans ce composant — deux « status » dans une même fonction se lisent
      // mal et se confondent à la relecture.
      const httpStatus = err instanceof ApiError ? err.status : 0;
      const code = err instanceof ApiError ? err.code : null;
      setError(
        code === 'OWN_TARGET'
          ? t('report.ownTarget')
          : httpStatus === 409
            ? t('report.already')
            : httpStatus === 404
              ? t('report.notFound')
              : t('report.failed')
      );
    } finally {
      setSending(false);
    }
  }, [reason, sending, targetType, targetRef, details, t]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <ThemedView style={styles.container}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderBottomColor: theme.backgroundElement }]}>
            <Pressable onPress={close} hitSlop={12} accessibilityRole="button">
              <ThemedText type="small" themeColor="textSecondary">
                {sent ? t('report.back') : t('report.cancel')}
              </ThemedText>
            </Pressable>
            <ThemedText type="smallBold">{t(`report.title.${targetType}`)}</ThemedText>
            {/* Équilibre le bouton de gauche pour centrer le titre. */}
            <View style={styles.headerSpacer} />
          </View>

          {sent ? (
            <View style={styles.doneBlock}>
              <View style={styles.doneIcon}>
                <Ionicons name="checkmark" size={26} color={Brand.encreSurMangue} />
              </View>
              <ThemedText type="smallBold" style={styles.centered}>
                {t('report.done')}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
                {t('report.doneHint')}
              </ThemedText>

              {/* D245 — le second geste n'est proposé QUE pour un membre : on ne
                  bloque pas une annonce, on bloque une personne. Et il n'est
                  pas proposé s'il est déjà posé (`onBloquerAussiAction`
                  absent), pour ne pas offrir un geste sans effet. */}
              {targetType === 'USER' && onBloquerAussiAction ? (
                <View style={styles.aussiBloquer}>
                  <Pressable onPress={onBloquerAussiAction} hitSlop={12} accessibilityRole="button">
                    <ThemedText type="linkPrimary" style={styles.centered}>
                      {tBlocage('signalerEtBloquer')}
                    </ThemedText>
                  </Pressable>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
                    {tBlocage('signalerEtBloquerAide')}
                  </ThemedText>
                </View>
              ) : null}
            </View>
          ) : status !== 'authenticated' ? (
            <View style={styles.doneBlock}>
              <ThemedText type="smallBold" style={styles.centered}>
                {t('report.gateTitle')}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
                {t('report.gateSubtitle')}
              </ThemedText>
              <BoutonPrincipal
                libelle={t('report.signIn')}
                onPressAction={() => {
                  close();
                  router.push('/login');
                }}
              />
            </View>
          ) : (
            <>
              <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                <ThemedText type="small" themeColor="textSecondary">
                  {t('report.intro')}
                </ThemedText>

                <View style={styles.reasons}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.sectionLabel}>
                    {t('report.reason')}
                  </ThemedText>
                  {REPORT_REASONS_BY_TARGET[targetType].map((key) => {
                    const active = reason === key;
                    return (
                      <Pressable
                        key={key}
                        onPress={() => setReason(key)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        style={({ pressed }) => [
                          styles.reasonRow,
                          {
                            borderColor: active ? Brand.mango : theme.backgroundElement,
                            backgroundColor: active
                              ? avecOpacite(MANGUE, 0.08)
                              : theme.backgroundElement,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <ThemedText type="small" style={styles.reasonLabel}>
                          {t(`report.reasons.${key}`)}
                        </ThemedText>
                        <Ionicons
                          name={active ? 'radio-button-on' : 'radio-button-off'}
                          size={18}
                          color={active ? Brand.mango : theme.textSecondary}
                        />
                      </Pressable>
                    );
                  })}
                </View>

                <View>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.sectionLabel}>
                    {t('report.details')}
                  </ThemedText>
                  <TextInput
                    style={[
                      styles.details,
                      { backgroundColor: theme.backgroundElement, color: theme.text },
                    ]}
                    placeholder={t('report.detailsPlaceholder')}
                    placeholderTextColor={theme.textSecondary}
                    value={details}
                    onChangeText={setDetails}
                    maxLength={DETAILS_MAX}
                    multiline
                    textAlignVertical="top"
                  />
                </View>

                {error !== null && (
                  <ThemedText type="small" style={{ color: theme.refus }}>
                    {error}
                  </ThemedText>
                )}
              </ScrollView>

              <View
                style={[
                  styles.footer,
                  {
                    borderTopColor: theme.backgroundElement,
                    paddingBottom: Math.max(insets.bottom, Spacing.three),
                  },
                ]}>
                {/* TOUJOURS actif (doctrine A209) : sans motif, le tap NOMME
                    ce qui manque au lieu de laisser un bouton mort. */}
                <BoutonPrincipal
                  libelle={t('report.submit')}
                  enCours={sending}
                  onPressAction={() =>
                    reason === null ? setError(t('report.reasonMissing')) : void submit()
                  }
                />
              </View>
            </>
          )}
        </KeyboardAvoidingView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSpacer: {
    width: 56,
  },
  scroll: {
    gap: Spacing.four,
    padding: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  sectionLabel: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: Font.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingBottom: Spacing.two,
  },
  reasons: {
    gap: Spacing.two,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
  },
  reasonLabel: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  details: {
    minHeight: 96,
    borderRadius: 14,
    padding: Spacing.three,
    fontSize: 15,
  },
  doneBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  doneIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.mango,
  },
  centered: {
    textAlign: 'center',
  },
  aussiBloquer: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
});
