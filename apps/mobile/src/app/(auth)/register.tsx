/**
 * (auth)/register.tsx — l'inscription (A208, refonte sur captures + passe UX).
 * ============================================================================
 * « Deviens Voyageur », réordonné pour le téléphone (passe expert du
 * 28/09) : les champs d'abord, chaînage clavier Prénom → Nom → E-mail →
 * Mot de passe → envoi, le social en logos seuls sous le CTA. PAS de champ
 * « Confirmer le mot de passe » : l'œil + l'autofill (le trousseau remplit
 * les deux champs d'un coup, la confirmation ne confirme rien) le rendent
 * inutile sur mobile — divergence UX ASSUMÉE avec le formulaire web,
 * consignée dans A208. Le serveur reste seul juge (RG-MOB-1). Succès →
 * l'étape code, l'état du parcours dans `auth-flow-state` (jamais en URL).
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInputInstance , Platform } from 'react-native';

import { Image } from 'expo-image';
import { useTranslations } from 'use-intl';

import { LEGAL_VERSIONS } from '@packages/legal/versions';

import {
  AuthCta,
  AuthCheckbox,
  AuthDivider,
  AuthError,
  AuthTextField,
  FieldLabel,
  MethodButton,
} from '@/components/auth/auth-kit';
import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthBrand, useAuthPalette } from '@/components/auth/auth-theme';
import { PasswordInput } from '@/components/auth/password-input';
import { PasswordStrengthMeter } from '@/components/auth/password-strength-meter';
import { Spacing } from '@/constants/theme';
import { FooterLine, Font } from '@/constants/typography';
import { register } from '@/lib/api/auth.api';
import { ApiError } from '@/lib/api/client';
import { setPendingRegistration } from '@/lib/auth-flow-state';
import { EMAIL_REGEX } from '@/lib/email';
import { getPasswordChecks, isPasswordValid } from '@/lib/password-rules';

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

export default function RegisterScreen() {
  const t = useTranslations('auth');
  const palette = useAuthPalette();
  // À L'INSCRIPTION, le consentement est celui de la case cochée : on le transmet avec
  // le jeton, ce qui crée le compte en un seul aller-retour. Sans lui, le serveur
  // répondrait CONSENT_REQUIRED — correct, mais un écran de plus pour rien.
  const { adopterLesJetons } = useSession();
  const {
    etat: etatSocial,
    connecter,
    monterLaRequeteGoogle,
    recevoirLeDemandeurGoogle,
    monterLaRequeteFacebook,
    recevoirLeDemandeurFacebook,
  } = useConnexionSociale({
    termsVersion: LEGAL_VERSIONS.terms,
    privacyVersion: LEGAL_VERSIONS.privacy,
  });

  // D144 lot 2 — le consentement est parti AVEC le jeton (case cochée), donc le serveur
  // crée le compte et rend `LOGGED_IN` en un seul aller-retour. `CONSENT_REQUIRED` ne
  // devrait pas arriver ici ; s'il arrivait, l'écran est DÉJÀ le bon endroit — on laisse
  // le membre finir à la main plutôt que de le renvoyer en boucle sur lui-même.
  useEffect(() => {
    if (etatSocial.etat !== 'reponse') return;
    const { reponse } = etatSocial;
    if (reponse.status !== 'LOGGED_IN' || !reponse.tokens) return;
    void adopterLesJetons(reponse.tokens).then(fermerLaParentheseAuth).catch(() => undefined);
  }, [adopterLesJetons, etatSocial]);
  const lastNameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const context = { firstName, lastName, email: normalizedEmail };

  // CTA toujours actif (passe UX) : au tap, le premier manquement est nommé.
  const localError = (): string | null => {
    if (firstName.trim().length === 0 || lastName.trim().length === 0) {
      return t('register.errors.MISSING_NAME');
    }
    if (normalizedEmail.length === 0) return t('common.errors.MISSING_EMAIL');
    if (!EMAIL_REGEX.test(normalizedEmail)) return t('register.errors.INVALID_EMAIL');
    if (password.length === 0) return t('common.errors.MISSING_PASSWORD');
    if (!isPasswordValid(getPasswordChecks(password, context))) {
      return t('register.errors.PASSWORD_INVALID');
    }
    if (!terms) return t('register.errors.TERMS_REQUIRED');
    return null;
  };

  const messageOf = (err: unknown): string => {
    if (!(err instanceof ApiError)) return t('common.errors.network');
    switch (err.code) {
      case 'EMAIL_ALREADY_USED':
        return t('register.errors.EMAIL_ALREADY_USED');
      case 'OTP_COOLDOWN':
        return t('otp.errors.OTP_COOLDOWN');
      case 'OTP_TOO_MANY':
        return t('otp.errors.OTP_TOO_MANY');
      case 'OTP_LOCKED':
        return t('otp.errors.OTP_LOCKED');
      case 'OTP_SEND_FAILED':
        // **Rien n'est parti, et il faut le DIRE.** Un message générique laisse
        // attendre un e-mail qui n'arrivera jamais ; celui-ci nomme le fait et
        // l'action. Aucun cooldown n'a été armé côté serveur : redemander
        // tout de suite fonctionne.
        return t('otp.errors.OTP_SEND_FAILED');
      default:
        // **Jamais le message du serveur.** Il est en ANGLAIS, et il arrivait tel quel
        // sous une interface française. On retombe sur une phrase générique localisée :
        // moins précise, mais lisible — *un message qu'on ne comprend pas ne vaut pas
        // mieux qu'un message vague, il vaut moins.*
        return t('common.errors.generic');
    }
  };

  const onSubmit = async () => {
    if (pending) return;
    const invalid = localError();
    if (invalid !== null) {
      setError(invalid);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { verificationToken } = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail,
        password,
        termsAccepted: true,
        termsVersion: LEGAL_VERSIONS.terms,
        privacyVersion: LEGAL_VERSIONS.privacy,
      });
      setPendingRegistration({ email: normalizedEmail, password, verificationToken });
      router.push('/register-verify');
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthScreen
      title={t('register.title')}
      subtitle={t('register.subtitle')}>
      <View style={styles.nameRow}>
        <View style={styles.nameCol}>
          <FieldLabel>{t('register.firstNameLabel')}</FieldLabel>
          <AuthTextField
            placeholder={t('register.firstNamePlaceholder')}
            autoComplete="given-name"
            textContentType="givenName"
            autoCapitalize="words"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => lastNameRef.current?.focus()}
            value={firstName}
            onChangeText={setFirstName}
          />
        </View>
        <View style={styles.nameCol}>
          <FieldLabel>{t('register.lastNameLabel')}</FieldLabel>
          <AuthTextField
            ref={lastNameRef}
            placeholder={t('register.lastNamePlaceholder')}
            autoComplete="family-name"
            textContentType="familyName"
            autoCapitalize="words"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
            value={lastName}
            onChangeText={setLastName}
          />
        </View>
      </View>

      <FieldLabel>{t('login.emailLabel')}</FieldLabel>
      <AuthTextField
        ref={emailRef}
        placeholder={t('register.emailPlaceholder')}
        autoCapitalize="none"
        // `username` ici aussi : c'est l'identifiant du compte qu'on crée, et
        // c'est ce mot qui fait proposer au trousseau d'ENREGISTRER le couple.
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        value={email}
        onChangeText={setEmail}
      />

      <FieldLabel>{t('login.passwordLabel')}</FieldLabel>
      <PasswordInput
        ref={passwordRef}
        // `newPassword` : iOS propose alors un mot de passe FORT et l'enregistre.
        // Avec `password`, il proposerait celui qu'il a déjà — à l'inscription,
        // c'est l'inverse du geste.
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={onSubmit}
      />
      <PasswordStrengthMeter password={password} context={context} />

      <AuthCheckbox
        checked={terms}
        onToggleAction={() => setTerms((v) => !v)}
        label={
          <>
            {t('register.termsPrefix')}
            <Text style={[styles.termsDoc, { color: palette.teal }]}>{t('register.termsCgu')}</Text>
            {t('register.termsMiddle')}
            <Text style={[styles.termsDoc, { color: palette.teal }]}>
              {t('register.termsPrivacy')}
            </Text>
            {t('register.termsSuffix')}
          </>
        }
      />

      {error !== null && <AuthError message={error} />}

      <AuthCta label={t('register.submit')} onPressAction={onSubmit} pending={pending} />

      <AuthDivider label={t('common.orContinueWith')} />
      {/*
        Les deux fournisseurs CÔTE À CÔTE, et non empilés (revue du 10/11).
        Empilés, ils ajoutaient 60 pt et l'écran cessait de tenir sur un
        iPhone : le second bouton et le lien « Déjà membre ? » passaient sous
        la ligne de flottaison. Un écran d'inscription qui demande de faire
        défiler pour voir ses propres options perd des inscriptions.

        Ils restent des BOUTONS, pas des pastilles rondes (D91) : le nom du
        fournisseur est écrit. Le verbe, lui, passe dans le libellé
        ACCESSIBLE — « Continuer avec Google » reste ce que lisent VoiceOver
        et TalkBack, et le séparateur juste au-dessus le dit à l'œil.

        Divergence ASSUMÉE avec le site, qui les garde empilés : sa colonne a
        la place, et le bouton officiel de Google veut sa largeur.
      */}
      <View style={styles.socialRow}>
        {/* Le hook de Google LÈVE à l'affichage sans identifiant : on ne le monte que
          s'il y en a un. Un garde placé sur le geste ne protège pas le montage. */}
      {monterLaRequeteGoogle ? <RequeteGoogle onPretAction={recevoirLeDemandeurGoogle} /> : null}
      {monterLaRequeteFacebook ? <RequeteFacebook onPretAction={recevoirLeDemandeurFacebook} /> : null}
      {fournisseursDe(PLATEFORME).map((fournisseur) => (
          <View key={fournisseur} style={styles.socialCol}>
            <MethodButton
              icon={<LogoDuFournisseur fournisseur={fournisseur} couleur={palette.title} />}
              label={t(`social.${fournisseur}Short`)}
              accessibilityLabel={t(`social.${fournisseur}`)}
              onPressAction={estVivant(fournisseur) ? () => void connecter(fournisseur) : undefined}
            />
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: palette.text }]}>{t('register.hasAccount')}</Text>
        <Pressable onPress={() => router.navigate('/login')} hitSlop={Spacing.one}>
          <Text style={styles.footerLink}>{t('register.loginLink')}</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  logo: {
    width: 20,
    height: 20,
  },
  socialRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  socialCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  nameCol: {
    flex: 1,
    gap: Spacing.three,
  },
  /**
   * Les textes de BAS NIVEAU — les conditions, le renvoi vers la connexion —
   * s'allègent (revue du 10/11). Ils accompagnent, ils ne hèlent pas : un
   * paragraphe de conditions en demi-gras pèse autant que le libellé d'un
   * champ, et l'œil n'a plus de raison de descendre vers le bouton.
   *
   * Ce qui porte l'affordance des liens n'est PAS la graisse : c'est le
   * soulignement ici, et la mangue sur le renvoi. On peut donc alléger sans
   * rien perdre de ce qui se clique.
   */
  termsDoc: {
    fontFamily: Font.medium,
    textDecorationLine: 'underline',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
  // « Déjà un compte ? » est une SORTIE, pas une proposition : qui a déjà un
  // compte la cherche et la trouve, les autres n'ont pas à la lire. 13 px,
  // comme la mention légale — le bas d'écran recule d'un bloc (revue du 10/11).
  footerText: {
    ...FooterLine,
  },
  footerLink: {
    ...FooterLine,
    // 400 : la MANGUE suffit à désigner le lien. Lui ajouter de la graisse,
    // c'est le signaler deux fois — et un bas d'écran n'a pas à se signaler.
    color: AuthBrand.mango,
  },
});
