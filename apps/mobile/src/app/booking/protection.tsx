/**
 * booking/protection.tsx — LA VALEUR ET LA PROTECTION (étape ②, A217).
 * =====================================================================
 * **R41.11 / D321 — YAMBA N'ASSURE RIEN, ET CET ÉCRAN NE LE DIT PLUS.** Le
 * palier payant « Garantie Yamba 500 € — +6 € » est RETIRÉ : il vendait une
 * couverture sans aucun mécanisme pour la verser, et le § 6.1 des CGU excluait
 * déjà la responsabilité pour « perte, vol ou détérioration ».
 *
 * Ce qui reste est la protection du PAIEMENT — séquestre à capture manuelle
 * (D31) et médiation —, qui est vraie et implémentée. Et **ce n'est pas une
 * assurance** : aucun régime, aucun agrément, aucune promesse sur la valeur du
 * contenu. ANO-WEB-33 tient donc toujours, et pour une raison plus forte.
 *
 * ── L'ORDRE DE L'ÉCRAN NE BOUGE PAS, MAIS SA RAISON CHANGE ─────────────────
 * A217 posait la valeur AVANT la protection parce que la valeur fixait le
 * plafond d'indemnisation. Ce motif a disparu avec le palier ; l'ordre garde
 * les autres (on déclare ce qu'on envoie, puis on lit comment on est protégé),
 * donc il reste — *mais on ne laisse pas un commentaire justifier une
 * disposition par une raison morte.*
 *
 * **La valeur déclarée reste exigée** : elle alimente les plafonds de confiance
 * (D71) et c'est ce qu'un médiateur regarde. GAR-04 reste vrai aussi — la prime
 * et la commission ne se mélangent jamais —, simplement la prime vaut zéro.
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { BookingStepFrame } from '@/components/booking/booking-step-frame';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { currentPricingParams, loadPricingParams } from '@/lib/api/pricing.api';
import { getPublicTrip, type PublicTrip } from '@/lib/api/trip.api';
import { setBookingDraft, useBookingDraft, type ProtectionTier } from '@/lib/booking-draft';
import { quoteDraft, validateValueStep } from '@/lib/booking-rules';
import { formatPrice } from '@/lib/trip-format';
import { revenir } from '@/lib/revenir';

export default function BookingProtectionScreen() {
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const t = useTranslations('booking');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const draft = useBookingDraft();

  const [trip, setTrip] = useState<PublicTrip | null>(null);
  const [failed, setFailed] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [params, setParams] = useState(currentPricingParams);

  useEffect(() => {
    let alive = true;
    if (!tripId) {
      setFailed(true);
      return;
    }
    void getPublicTrip(tripId)
      .then((loaded) => {
        if (alive) setTrip(loaded);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    void loadPricingParams().then((p) => {
      if (alive) setParams(() => p);
    });
    return () => {
      alive = false;
    };
  }, [tripId]);

  const errors = useMemo(() => validateValueStep(draft), [draft]);

  const onContinue = useCallback(() => {
    if (Object.keys(errors).length > 0) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    router.push({ pathname: '/booking/content', params: { tripId: trip?.id ?? '' } });
  }, [errors, trip?.id]);

  if (failed) {
    return (
      <ThemedView style={styles.centered}>
        <ThemedText type="subtitle">{t('unavailable.title')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centeredText}>
          {t('unavailable.body')}
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={() => revenir()}>
          <ThemedText type="smallBold">{t('unavailable.cta')}</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  if (!trip) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator color={Brand.mango} />
      </ThemedView>
    );
  }

  const quote = quoteDraft(draft, trip, params);
  // R41.11 / D321 — `cap` et `premium` sont partis avec le palier payant. Ils
  // lisaient les paramètres de la plateforme pour qu'un admin ne fasse pas
  // mentir l'écran ; il n'y a plus d'écran à faire mentir.

  return (
    <BookingStepFrame
      title={t('protection.title')}
      subtitle={t('protection.subtitle')}
      step={2}
      priceLabel={
        quote.ok === true ? formatPrice(quote.quote.totalShipperCents, trip.currencyCode, locale) : null
      }
      priceHint={quote.ok === true ? t('bar.allIn') : t('bar.quoteError.GENERIC')}
      ctaLabel={t('bar.continue')}
      onContinueAction={onContinue}>
      {/* LA VALEUR — d'abord, parce qu'elle fixe le plafond ci-dessous. */}
      <View style={[styles.card, { borderColor: theme.backgroundElement }]}>
        <View style={styles.row}>
          <View style={styles.rowTexts}>
            <ThemedText type="smallBold">{t('protection.valueLabel')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('protection.valueHint')}
            </ThemedText>
          </View>
          <View style={styles.amount}>
            <TextInput
              value={draft.declaredValueEur}
              onChangeText={(declaredValueEur) => setBookingDraft({ declaredValueEur })}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={6}
              placeholder="150"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel={t('protection.valueLabel')}
              style={[styles.amountInput, { color: theme.text }]}
            />
            <ThemedText type="small" themeColor="textSecondary">
              €
            </ThemedText>
          </View>
        </View>
      </View>
      {showErrors && errors.declaredValueEur ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={15} color={Brand.mango} />
          <ThemedText type="small" style={{ color: Brand.mango }}>
            {t(`protection.errors.${errors.declaredValueEur}`)}
          </ThemedText>
        </View>
      ) : null}

      {/* LA PROTECTION — deux lignes, la pastille à droite, le prix au bout. */}
      <ThemedText type="subtitle">{t('protection.cardTitle')}</ThemedText>
      <View style={[styles.card, { borderColor: theme.backgroundElement }]}>
        <TierRow
          tier="BASIC"
          title={t('protection.basic.title')}
          description={t('protection.basic.description')}
          price={t('protection.basic.price')}
        />
        {/* R41.11 / D321 — LE PALIER PAYANT EST RETIRÉ, ET SON DÉPLIANT
            D'EXCLUSIONS AVEC LUI. Il vendait 500 € de couverture pour 6 € sans
            aucun mécanisme de versement (R41.10 : le plafond n'avait que des
            consommateurs d'AFFICHAGE), et le § 6.1 des CGU exclut la
            responsabilité pour « perte, vol ou détérioration » — *Yamba
            excluait par contrat ce qu'elle vendait par ailleurs.*

            Garder la liste des exclusions ferait croire qu'il reste une
            couverture dont ce serait le périmètre : il n'y a plus rien à
            exclure.

            Et PAS de palier grisé « bientôt » : dans un tunnel de paiement,
            « bientôt » pose la question qu'il veut éviter — « donc je suis
            couvert de quoi, là, maintenant ? » (D100, R41.1).

            Le jour où un assureur est contractualisé, le palier revient AVEC
            SON NOM : c'est le plan de GAR-02, le schéma est prêt (GAR-03). */}
      </View>
    </BookingStepFrame>
  );

  function TierRow({
    tier,
    title,
    description,
    price,
  }: {
    tier: ProtectionTier;
    title: string;
    description: string;
    price: string;
  }) {
    const active = draft.protection === tier;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: active }}
        accessibilityLabel={[title, description, price].join(' ')}
        onPress={() => setBookingDraft({ protection: tier })}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
        <View style={styles.rowTexts}>
          <ThemedText type="smallBold">{title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {description}
          </ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {price}
        </ThemedText>
        <View style={[styles.radio, { borderColor: active ? Brand.mango : theme.textSecondary }]}>
          {active ? <View style={[styles.radioDot, { backgroundColor: Brand.mango }]} /> : null}
        </View>
      </Pressable>
    );
  }
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.five },
  centeredText: { textAlign: 'center' },
  card: { borderRadius: 16, borderWidth: 1, paddingHorizontal: Spacing.four },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  rowTexts: { flex: 1, minWidth: 0, gap: 2 },
  hairline: { height: StyleSheet.hairlineWidth },
  amount: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  amountInput: { minWidth: 56, fontSize: 17, fontFamily: Font.bold, textAlign: 'right', paddingVertical: 0 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
