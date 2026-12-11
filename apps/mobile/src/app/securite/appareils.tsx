/**
 * securite/appareils.tsx — mes appareils connectés (R24.2, D277)
 * ================================================================================
 * **LA PAGE QU'ON OUVRE QUAND ON CRAINT QU'UN AUTRE AIT SA SESSION.** Quatre
 * routes la servent depuis D78 (`GET /auth/me/sessions` et trois `DELETE`) et le
 * téléphone n'en appelait aucune : *une fonction de sécurité absente de
 * l'appareil qu'on a dans la main est absente au moment où on en a besoin.*
 *
 * ── AUCUNE FENÊTRE SUDO ICI, ET C'EST VOULU ─────────────────────────────────
 * Les trois révocations ne passent pas par `requireSudo`, contrairement au
 * changement de mot de passe (D276). La raison tient : *fermer une session
 * n'ouvre rien ; c'est le geste de quelqu'un qui est déjà inquiet, et lui
 * demander un code par e-mail le ferait attendre pendant qu'un intrus est
 * connecté.* **Un front qui durcit une règle que le serveur a délibérément
 * assouplie invente une règle.**
 *
 * ── LE SERVEUR TRIE DÉJÀ ────────────────────────────────────────────────────
 * Session courante d'abord, puis activité décroissante. Le front ne retrie pas :
 * *quand le serveur sait trancher, le front ne recompose pas le verdict.*
 *
 * ── LE TROISIÈME GESTE SE DISTINGUE DES DEUX AUTRES ─────────────────────────
 * « Me déconnecter partout » **tue la session courante**. L'écran enchaîne donc
 * sur une déconnexion LOCALE : *un geste qui révoque celui qui l'a demandé doit
 * finir par le dire à l'appareil qui l'a demandé*, sinon l'app reste sur un état
 * qui n'existe plus.
 *
 * ── RIEN N'EST RÉÉCRIT ──────────────────────────────────────────────────────
 * Les quatre états viennent de `lib/etat-de-liste.ts`, l'ancienneté de
 * `ancienneteDe` (*aucun formateur de date n'est recopié*), les règles de
 * `lib/mes-appareils.ts`, la grammaire de `BlocDeReglages` / `RangeeDeReglage`,
 * et la sortie locale de `signOut`.
 */
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useTranslations } from 'use-intl';

import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  deconnecterLesAutresAppareils,
  deconnecterPartout,
  deconnecterUnAppareil,
  listerMesAppareils,
} from '@/lib/api/privacy.api';
import { ancienneteDe } from '@/lib/boite';
import { etatDeLaListe } from '@/lib/etat-de-liste';
import {
  identifiantValide,
  ilYADAutresAppareils,
  nombreDAutresAppareils,
  type AppareilServi,
} from '@/lib/mes-appareils';
import { useSession } from '@/lib/session-context';

export default function AppareilsScreen() {
  const t = useTranslations('tabs');
  const theme = useTheme();
  const { signOut } = useSession();

  const [appareils, setAppareils] = useState<AppareilServi[] | null>(null);
  const [echec, setEchec] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const { items } = await listerMesAppareils();
      setAppareils(items);
      setEchec(false);
    } catch {
      // *Un état vide affirmé après une lecture ratée est un mensonge* : on ne
      // remet PAS la liste à vide, on dit qu'on ne sait rien.
      setEchec(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger])
  );

  const etat = etatDeLaListe({ elements: appareils, echec });

  /** L'ancienneté en deux mots : `ancienneteDe` rend une UNITÉ et un NOMBRE. */
  const vuQuand = useCallback(
    (iso: string): string => {
      const age = ancienneteDe(iso, Date.now());
      return t('appareils.vu', { quand: t(`clefs.age.${age.unite}`, { count: age.valeur }) });
    },
    [t]
  );

  const agir = useCallback(
    async (geste: () => Promise<unknown>, succes: string, couranteTombe: boolean) => {
      if (occupe) return;
      setOccupe(true);
      setMessage(null);
      try {
        await geste();
        if (couranteTombe) {
          // Le serveur vient de tuer la session qui a posé la question : l'app
          // doit le dire à elle-même, sinon elle reste sur un état mort.
          await signOut();
          return;
        }
        setMessage(succes);
        await charger();
      } catch {
        setMessage(t('appareils.echec'));
      } finally {
        setOccupe(false);
      }
    },
    [occupe, signOut, charger, t]
  );

  /** Un geste irréversible se CONFIRME, et par le système (D143, D175). */
  const confirmer = useCallback(
    (titre: string, corps: string, suite: () => void) => {
      Alert.alert(titre, corps, [
        { text: t('appareils.annuler'), style: 'cancel' },
        { text: t('appareils.deconnecter'), style: 'destructive', onPress: suite },
      ]);
    },
    [t]
  );

  const demanderUn = useCallback(
    (a: AppareilServi) => {
      // Le serveur refuse un identifiant mal formé (`INVALID_ID`) : on évite
      // l'aller-retour sans pour autant décider à sa place.
      if (!identifiantValide(a.jti)) return;
      const nom = a.device.trim().length > 0 ? a.device : t('appareils.inconnu');
      confirmer(
        a.current ? t('appareils.confirmerCeluiCi') : t('appareils.confirmerUn'),
        a.current ? t('appareils.confirmerCeluiCiCorps') : t('appareils.confirmerUnCorps', { appareil: nom }),
        () => void agir(() => deconnecterUnAppareil(a.jti), t('appareils.faitUn'), a.current)
      );
    },
    [agir, confirmer, t]
  );

  const liste = appareils ?? [];
  const autres = nombreDAutresAppareils(liste);

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView edges={['top']}>
        <EnTeteDePage titre={t('appareils.titre')} retour={t('clefs.titre')} repli="/securite" />
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.zone}>
        <View style={styles.bloc}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('appareils.aide')}
          </ThemedText>
        </View>

        {etat === 'chargement' ? (
          <View style={styles.bloc}>
            <ActivityIndicator />
            <ThemedText type="small" themeColor="textSecondary">
              {t('appareils.chargement')}
            </ThemedText>
          </View>
        ) : etat === 'erreur' ? (
          <View style={styles.bloc}>
            {/* On dit qu'on ne SAIT rien — jamais « aucun appareil ». */}
            <ThemedText type="small" style={{ color: theme.refus }}>
              {t('appareils.erreur')}
            </ThemedText>
            <BoutonPrincipal libelle={t('appareils.reessayer')} onPressAction={() => void charger()} />
          </View>
        ) : (
          <>
            <BlocDeReglages retrait={0}>
              {liste.map((a) => (
                <RangeeDeReglage
                  key={a.jti}
                  icone={a.current ? 'visage' : 'cle'}
                  libelle={a.device.trim().length > 0 ? a.device : t('appareils.inconnu')}
                  valeur={a.current ? t('appareils.celuiCi') : vuQuand(a.lastActivityAt)}
                  onPressAction={() => demanderUn(a)}
                  attire={a.current}
                />
              ))}
            </BlocDeReglages>

            {/* L'état « vide » est NORMAL et se dit avec une phrase : il n'y a
                qu'un appareil, le nôtre. *Un écran vide sans phrase se lit comme
                un chargement qui n'a jamais fini.* */}
            {!ilYADAutresAppareils(liste) ? (
              <View style={styles.bloc}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('appareils.vide')}
                </ThemedText>
              </View>
            ) : (
              /* Un bouton qui ne peut rien faire est une promesse (D178 0A) :
                 il n'apparaît que s'il y a d'autres appareils à fermer. */
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: occupe }}
                disabled={occupe}
                onPress={() =>
                  confirmer(
                    t('appareils.confirmerLesAutres'),
                    t('appareils.confirmerLesAutresCorps', { count: autres }),
                    () =>
                      void agir(
                        deconnecterLesAutresAppareils,
                        t('appareils.fait', { count: autres }),
                        false
                      )
                  )
                }
                style={styles.secondaire}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t('appareils.lesAutres')}
                </ThemedText>
              </Pressable>
            )}

            <View style={styles.bloc}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: occupe }}
                disabled={occupe}
                onPress={() =>
                  confirmer(t('appareils.confirmerPartout'), t('appareils.confirmerPartoutCorps'), () =>
                    void agir(deconnecterPartout, '', true)
                  )
                }
                style={styles.secondaire}>
                <ThemedText type="smallBold" style={{ color: theme.refus }}>
                  {t('appareils.partout')}
                </ThemedText>
              </Pressable>
              <ThemedText type="small" themeColor="textSecondary">
                {t('appareils.partoutAide')}
              </ThemedText>
            </View>
          </>
        )}

        {message !== null ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.bloc}>
            {message}
          </ThemedText>
        ) : null}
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
  secondaire: { marginHorizontal: Spacing.four, minHeight: 44, justifyContent: 'center' },
});
