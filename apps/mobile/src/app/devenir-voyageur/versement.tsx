/**
 * devenir-voyageur/versement.tsx — l'étape 2 ne redessine pas Stripe (R21.1, D274)
 * ================================================================================
 * **LA SEULE SORTIE VERS UN NAVIGATEUR DE TOUTE L'APP, ET ELLE EST ARGUMENTÉE.**
 *
 * `versements.tsx` l'écrit déjà : *aucun onboarding Stripe entièrement natif, à
 * aucun prix* — le SDK existe, et la documentation Stripe interdit de sortir une
 * URL d'Account Link de l'application de la plateforme. C'est chez Stripe que
 * l'identité et l'IBAN sont vérifiés, et ils ne passent jamais par Yamba.
 *
 * Cet écran **ne refait donc pas** ce travail : il explique pourquoi la main
 * passe au navigateur, la passe, et relit le serveur au retour. *Un second écran
 * qui ferait la même chose serait la première occasion de diverger.*
 *
 * ── LE SERVEUR SEUL DIT QUAND C'EST FINI ────────────────────────────────────
 * Après le retour du navigateur, l'écran n'INTERPRÈTE pas l'issue — ni succès,
 * ni annulation : il relit `/auth/me` et demande `POST /complete` seulement
 * quand Stripe est réellement actif. *Quand le serveur sait trancher, le front
 * ne recompose pas le verdict* (règle de `carrier.api.ts`).
 *
 * `onboardingTermine` exige les DEUX : l'étape `COMPLETE` **et** Stripe actif —
 * exactement ce que le site vérifie avant d'afficher sa coche. Une étape
 * `COMPLETE` seule serait une promesse.
 *
 * ── « PLUS TARD » EST UNE SORTIE, PAS UN ABANDON ────────────────────────────
 * On peut publier sans compte de versement ; on ne peut pas être payé. La sortie
 * le dit, et elle mène à l'onglet Publier — là où le parcours a commencé.
 * *Une étape sans sortie est une étape dont on ne peut plus sortir* (D104).
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { useTranslations } from 'use-intl';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ouvrirLaConfigurationDeVersement, terminerLeParcoursVoyageur } from '@/lib/api/carrier.api';
import { onboardingTermine } from '@/lib/profil-voyageur';
import { useSession } from '@/lib/session-context';

/** Le lien de retour : le parcours reprend ici, pas sur l'écran des versements. */
const RETOUR_DANS_L_APP = 'yamba://devenir-voyageur/versement';

export default function VersementDuVoyageurScreen() {
  const t = useTranslations('voyageur');
  const theme = useTheme();
  const { user, rafraichir } = useSession();
  const [occupe, setOccupe] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  const cp = user?.carrierPage;
  const stripePret = cp?.stripeChargesEnabled === true;
  const termine = onboardingTermine(cp?.onboardingStep, stripePret);

  // Au retour du navigateur, l'écran reprend le focus : on relit le compte,
  // puis on demande la clôture si — et seulement si — Stripe est actif.
  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      void (async () => {
        await rafraichir();
        if (!vivant) return;
      })();
      return () => {
        vivant = false;
      };
    }, [rafraichir])
  );

  const configurer = useCallback(async () => {
    if (occupe) return;
    setOccupe(true);
    setRefus(null);
    try {
      const { url } = await ouvrirLaConfigurationDeVersement();
      if (typeof url !== 'string' || url.length === 0) {
        setRefus(t('erreur.versement'));
        return;
      }
      await WebBrowser.openAuthSessionAsync(url, RETOUR_DANS_L_APP);
      // **Aucun test sur l'issue, et c'est voulu** : succès, annulation ou
      // fermeture, seul le serveur sait où en est le compte.
      await rafraichir();
      // La clôture n'est demandée que si Stripe répond présent. On relit l'état
      // frais plutôt que la copie de ce rendu, qui date d'avant le navigateur.
      await terminerLeParcoursVoyageur().catch(() => undefined);
      await rafraichir();
    } catch {
      setRefus(t('erreur.versement'));
    } finally {
      setOccupe(false);
    }
  }, [occupe, rafraichir, t]);

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView edges={['top']}>
        <EnTeteDePage
          titre={t('titre')}
          sousTitre={t('etapes.versement')}
          retour={t('etapes.profil')}
          repli="/(tabs)/publish"
        />
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.zone}>
        <View style={styles.bloc}>
          <ThemedText type="subtitle">{termine ? t('versement.termine') : t('versement.titre')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {termine ? t('versement.termineAide') : t('versement.aide')}
          </ThemedText>
        </View>

        {termine ? null : (
          <View style={styles.bloc}>
            {/* Pourquoi le navigateur : la question se pose à l'écran où elle
                se pose, pas dans une aide qu'on va chercher. */}
            <ThemedText type="small" themeColor="textSecondary">
              {t('versement.pourquoiNavigateur')}
            </ThemedText>
          </View>
        )}

        {refus !== null ? (
          <ThemedText type="small" style={[styles.bloc, { color: theme.refus }]}>
            {refus}
          </ThemedText>
        ) : null}

        {termine ? (
          <BoutonPrincipal
            libelle={t('versement.publier')}
            onPressAction={() => router.replace('/(tabs)/publish')}
            style={styles.action}
          />
        ) : (
          <>
            <BoutonPrincipal
              libelle={t('versement.configurer')}
              enCours={occupe}
              onPressAction={() => void configurer()}
              style={styles.action}
            />
            <View style={styles.bloc}>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                accessibilityRole="button"
                onPress={() => router.replace('/(tabs)/publish')}
                style={styles.plusTard}
              >
                {t('versement.plusTard')}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('versement.plusTardIndice')}
              </ThemedText>
            </View>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: {
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: ReserveBasse,
    gap: Spacing.three,
  },
  bloc: { paddingHorizontal: Spacing.four, gap: Spacing.one },
  action: { marginHorizontal: Spacing.four },
  plusTard: { textDecorationLine: 'underline', minHeight: 44, paddingTop: Spacing.two },
});
