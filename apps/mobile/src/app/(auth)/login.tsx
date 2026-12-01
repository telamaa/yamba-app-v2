/**
 * (auth)/login.tsx — la connexion, IDENTIFIER-FIRST (itération Revolut, A208).
 * ============================================================================
 * L'adresse d'abord, la méthode ensuite (réf. captures/auth/3) : UN champ
 * e-mail, « Continuer » grisé tant que l'adresse n'est pas valide (doctrine :
 * le désactivé n'est permis que quand UN SEUL champ visible l'explique —
 * validation live), puis une CONFIRMATION de l'adresse (avec l'anti-
 * énumération, une faute de frappe = un code qui ne viendrait jamais, en
 * silence) — et « ou » : e-mail + mot de passe, Google, Facebook.
 *
 * TANT QUE le lot serveur « code par e-mail » n'existe pas (décision du
 * 28/09 : UI d'abord, serveur ensuite), « Continuer » confirmé mène à
 * l'étape MOT DE PASSE, adresse verrouillée — zéro écran fantôme (A203) ;
 * le jour du lot, cette navigation bascule vers le parcours code.
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View , Platform } from 'react-native';

import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTranslations } from 'use-intl';

import {
  AuthCta,
  AuthDivider,
  AuthTextField,
  MethodButton,
} from '@/components/auth/auth-kit';
import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthBrand, AuthRadius, useAuthPalette } from '@/components/auth/auth-theme';
import { Spacing } from '@/constants/theme';
import { FooterLine, Font } from '@/constants/typography';
import {
  consumeLoginPrefill,
  setLoginEmail,
  type LoginNotice,
} from '@/lib/auth-flow-state';
import { isValidEmail } from '@/lib/email';

import { estVivant, fournisseursDe, type FournisseurSocial } from '@/lib/connexions-sociales';
import { useConnexionSociale } from '@/hooks/use-connexion-sociale';
import { RequeteFacebook } from '@/components/auth/requete-facebook';
import { RequeteGoogle } from '@/components/auth/requete-google';
import { fermerLaParentheseAuth } from '@/lib/parenthese-auth';
import { useSession } from '@/lib/session-context';
import { LogoApple } from '@/components/ui/logo-apple';

/** Les logos, résolus à la compilation (Metro exige un `require` littéral). */
const LOGOS = {
  google: require('@/assets/images/google-g.svg'),
  facebook: require('@/assets/images/facebook-f.svg'),
} as const;

/**
 * L'icône d'un fournisseur. Apple ne s'embarque PAS en image : sa marque est servie par
 * son SF Symbol officiel (`apple.logo`), qu'Apple exige et qui suit la teinte du système.
 */
function LogoDuFournisseur({ fournisseur, couleur }: { fournisseur: FournisseurSocial; couleur: string }) {
  if (fournisseur === 'apple') return <LogoApple taille={LOGO_TAILLE} couleur={couleur} />;
  return <Image source={LOGOS[fournisseur]} style={styles.logo} />;
}

const LOGO_TAILLE = 18;

/** La plateforme, lue une fois ; `web` suit iOS (pas de Facebook). */
const PLATEFORME = Platform.OS === 'android' ? 'android' : 'ios';

export default function LoginScreen() {
  const t = useTranslations('auth');
  const palette = useAuthPalette();
  // Pas de consentement ici : à la CONNEXION, personne n'a coché les CGU. Un compte
  // neuf reviendra donc en `CONSENT_REQUIRED`, et on l'envoie s'inscrire plutôt que de
  // créer un compte sans consentement — ce que le serveur refuse de toute façon.
  const { adopterLesJetons } = useSession();
  const {
    etat: etatSocial,
    connecter,
    monterLaRequeteGoogle,
    recevoirLeDemandeurGoogle,
    monterLaRequeteFacebook,
    recevoirLeDemandeurFacebook,
  } = useConnexionSociale();

  // D144 lot 2 — CE QUE L'ON FAIT DE LA RÉPONSE DU SERVEUR.
  // `LOGGED_IN` : les jetons sont là, la session s'adopte et la parenthèse d'auth se
  // referme (D132) — exactement comme après un mot de passe, parce qu'une session ne
  // doit pas différer selon la porte d'entrée.
  // `CONSENT_REQUIRED` : compte NEUF sans CGU acceptées. Ce n'est pas une erreur, c'est
  // un état du produit — on envoie s'inscrire plutôt que de créer un compte sans
  // consentement, ce que le serveur refuse de toute façon.
  useEffect(() => {
    if (etatSocial.etat !== 'reponse') return;
    const { reponse } = etatSocial;
    if (reponse.status === 'CONSENT_REQUIRED') {
      router.push('/register');
      return;
    }
    if (!reponse.tokens) return;
    void adopterLesJetons(reponse.tokens).then(fermerLaParentheseAuth).catch(() => undefined);
  }, [adopterLesJetons, etatSocial]);

  const [email, setEmail] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<LoginNotice | null>(null);

  // Un parcours voisin (OTP vérifié, mot de passe changé) ramène ici avec
  // l'e-mail et son bandeau — consommés une seule fois.
  useFocusEffect(
    useCallback(() => {
      const prefill = consumeLoginPrefill();
      if (prefill !== null) {
        setEmail(prefill.email);
        setNotice(prefill.notice);
      }
    }, [])
  );

  const normalized = email.trim().toLowerCase();
  const emailValid = isValidEmail(normalized);

  const proceedWithEmail = () => {
    setConfirming(false);
    setLoginEmail(normalized);
    // Étape MOT DE PASSE tant que le parcours « code par e-mail » n'a pas
    // son serveur — le point de bascule du futur lot est ICI.
    router.push('/login-password');
  };

  const openPasswordMethod = () => {
    setLoginEmail(emailValid ? normalized : null);
    router.push('/login-password');
  };

  return (
    <AuthScreen
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      dismissGlyph="close">
      {notice !== null && (
        <View style={[styles.notice, { borderColor: palette.teal }]}>
          <Text style={[styles.noticeText, { color: palette.teal }]}>
            {t(`login.notices.${notice}`)}
          </Text>
        </View>
      )}

      <AuthTextField
        placeholder={t('login.emailPlaceholder')}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        autoFocus
        returnKeyType="done"
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={() => emailValid && setConfirming(true)}
      />

      <AuthCta
        label={t('login.continue')}
        onPressAction={() => setConfirming(true)}
        disabled={!emailValid}
      />

      <AuthDivider label={t('common.or')} />

      <MethodButton
        icon={
          <Ionicons name="key" size={18} color={palette.title} />
        }
        label={t('login.methodPassword')}
        onPressAction={openPasswordMethod}
      />
      {/* La liste vient de `lib/connexions-sociales.ts` : un seul domicile pour les deux
          écrans (D105). Facebook ne paraît plus sur iOS — règle 4.8 de l'App Store, et
          aucune route `/auth/facebook` côté serveur. Les boutons restent INERTES tant
          que le flux natif n'existe pas (lot à part) : la dette est nommée dans la
          règle, elle n'est plus dispersée dans les écrans. */}
      {/* Le hook de Google LÈVE à l'affichage sans identifiant : on ne le monte que
          s'il y en a un. Un garde placé sur le geste ne protège pas le montage. */}
      {monterLaRequeteGoogle ? <RequeteGoogle onPretAction={recevoirLeDemandeurGoogle} /> : null}
      {monterLaRequeteFacebook ? <RequeteFacebook onPretAction={recevoirLeDemandeurFacebook} /> : null}
      {fournisseursDe(PLATEFORME).map((fournisseur) => (
        <MethodButton
          key={fournisseur}
          icon={<LogoDuFournisseur fournisseur={fournisseur} couleur={palette.title} />}
          label={t(`social.${fournisseur}`)}
          // D144 lot 2 — un bouton n'est VIVANT que si les deux bouts existent : le
          // serveur sait traiter le jeton ET le client sait l'obtenir. Facebook n'a
          // pas de second bout ici, et son bouton reste donc sans geste — la dette
          // est nommée dans `lib/connexions-sociales.ts`, pas dispersée ici.
          onPressAction={estVivant(fournisseur) ? () => void connecter(fournisseur) : undefined}
        />
      ))}

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: palette.text }]}>{t('login.noAccount')}</Text>
        <Pressable onPress={() => router.push('/register')} hitSlop={Spacing.one}>
          <Text style={styles.footerLink}>{t('login.registerLink')}</Text>
        </Pressable>
      </View>

      {/* La confirmation d'adresse (réf. capture 16.16.43) : une carte au
          centre, l'adresse en gras, Confirmer / Retour. */}
      <Modal
        visible={confirming}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirming(false)}>
        <Pressable style={styles.backdrop} onPress={() => setConfirming(false)}>
          <Pressable style={[styles.confirmCard, { backgroundColor: palette.card }]}>
            <Text style={[styles.confirmEmail, { color: palette.title }]}>{normalized}</Text>
            <Text style={[styles.confirmBody, { color: palette.muted }]}>
              {t('login.confirmBody')}
            </Text>
            <AuthCta label={t('login.confirmYes')} onPressAction={proceedWithEmail} />
            <Pressable
              onPress={() => setConfirming(false)}
              hitSlop={Spacing.one}
              style={styles.confirmBack}>
              <Text style={[styles.confirmBackLabel, { color: palette.text }]}>
                {t('login.confirmBack')}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderWidth: 1,
    borderRadius: AuthRadius,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  noticeText: {
    fontSize: 14,
    fontFamily: Font.semibold,
  },
  logo: {
    width: 20,
    height: 20,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
  // Le gabarit du pied d'écran, partagé avec l'inscription et la bienvenue
  // (revue du 10/11) : les trois lignes offrent la même sortie, elles se
  // composent donc de la même façon. Le pourquoi est dans `FooterLine`.
  footerText: {
    ...FooterLine,
  },
  footerLink: {
    ...FooterLine,
    // La MANGUE suffit à désigner le lien ; la graisse le signalerait une
    // seconde fois.
    color: AuthBrand.mango,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  confirmCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  confirmEmail: {
    fontSize: 18,
    fontFamily: Font.bold,
    textAlign: 'center',
  },
  confirmBody: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  confirmBack: {
    alignSelf: 'center',
    paddingVertical: Spacing.one,
  },
  confirmBackLabel: {
    fontSize: 15,
    fontFamily: Font.semibold,
  },
});
