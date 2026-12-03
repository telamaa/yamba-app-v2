/**
 * (auth)/login-password.tsx — l'étape mot de passe (identifier-first, A208).
 * ==========================================================================
 * La deuxième marche du parcours Revolut : l'adresse vient de l'étape
 * identifier (`auth-flow-state`), affichée en chip avec « Modifier » ; si
 * l'on est arrivé par la méthode « e-mail et mot de passe » sans adresse
 * valide, le champ e-mail s'affiche ici. « Rester connecté » = le VRAI
 * `rememberMe` serveur (7 j / 60 min, décoché par défaut — A62). Les refus
 * parlent par `details.code` (RG-MOB-1). Succès → la feuille se referme.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTranslations } from 'use-intl';

import {
  AuthCheckbox,
  AuthError,
  AuthTextField,
  AuthCta,
  FieldLabel,
  TealLink,
} from '@/components/auth/auth-kit';
import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthRadius, useAuthPalette } from '@/components/auth/auth-theme';
import { PasswordInput } from '@/components/auth/password-input';
import { Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { ApiError } from '@/lib/api/client';
import { getLoginEmail, setLoginEmail, setPendingLoginCode } from '@/lib/auth-flow-state';
import { requestLoginCode } from '@/lib/api/auth.api';
import { isValidEmail } from '@/lib/email';
import { fermerLaParentheseAuth } from '@/lib/parenthese-auth';
import { useSession } from '@/lib/session-context';

/**
 * Les refus de connexion que CET écran traduit. **`MISSING_FIELDS` manquait**, là où le
 * site le connaît depuis D96 (`LOGIN_ERROR_CODES`, quatre codes contre trois ici) — un
 * champ vide parvenu au serveur rendait donc « Email and password are required! » en
 * anglais. *L'écart ne se lit pas, il se COMPTE* : quatre contre trois, et une fiche de
 * parité compare désormais les deux listes.
 */
const TRANSLATED_ERROR_CODES = new Set([
  'INVALID_CREDENTIALS',
  'TOO_MANY_ATTEMPTS',
  'ACCOUNT_SUSPENDED',
  'MISSING_FIELDS',
]);

export default function LoginPasswordScreen() {
  const t = useTranslations('auth');
  const palette = useAuthPalette();
  const { signIn } = useSession();
  const lockedEmail = getLoginEmail();
  const [email, setEmail] = useState(lockedEmail ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [pending, setPending] = useState(false);
  const [codePending, setCodePending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalized = email.trim().toLowerCase();

  const messageOf = (err: unknown): string => {
    if (err instanceof ApiError) {
      if (err.code !== null && TRANSLATED_ERROR_CODES.has(err.code)) {
        return t(`login.errors.${err.code}`);
      }
      // **Jamais le message du serveur.** Il est en ANGLAIS, et il arrivait tel quel
      // sous une interface française. On retombe sur une phrase générique localisée :
      // moins précise, mais lisible — *un message qu'on ne comprend pas ne vaut pas
      // mieux qu'un message vague, il vaut moins.*
      return t('common.errors.generic');
    }
    return t('login.errors.network');
  };

  /**
   * D158 (PR 3) — demander un code et passer à l'écran de saisie.
   *
   * **La porte n'est pas la soumission du formulaire, et ce n'est pas un détail** : en
   * faire le geste par défaut enverrait un e-mail à chaque faute de frappe sur le mot de
   * passe. Le mot de passe reste la soumission ; ceci est une alternative, offerte sous
   * elle. *(PR 5 arbitrera sa PLACE parmi les alternatives — ici elle est seulement
   * atteignable : un écran que rien n'ouvre est du code mort.)*
   *
   * On avance vers la saisie **même si l'adresse n'a pas de compte** : le serveur répond la
   * même chose dans les deux cas (D158 1B), et s'arrêter ici serait justement la fuite.
   */
  const onDemanderUnCode = async () => {
    if (pending || codePending) return;
    if (!isValidEmail(normalized)) {
      setError(t('register.errors.INVALID_EMAIL'));
      return;
    }
    setCodePending(true);
    setError(null);
    try {
      const { expiresAt } = await requestLoginCode(normalized);
      setPendingLoginCode({ email: normalized, expiresAt, rememberMe: remember });
      router.push('/login-code');
    } catch (err) {
      // Cette route rend 200 quoi qu'il arrive sauf refus réseau (quota par IP) : ce qui
      // tombe ici n'est pas un verdict sur le compte, et le message anglais de l'API n'a
      // rien à faire sous les yeux de l'Expéditeur (D96 4A, D83).
      setError(
        err instanceof ApiError && err.code === 'TOO_MANY_REQUESTS_FROM_IP'
          ? t('loginCode.errors.TOO_MANY_REQUESTS_FROM_IP')
          : t('loginCode.errors.generic')
      );
    } finally {
      setCodePending(false);
    }
  };

  const onSubmit = async () => {
    if (pending || codePending) return;
    if (!isValidEmail(normalized)) {
      setError(t('register.errors.INVALID_EMAIL'));
      return;
    }
    if (password.length === 0) {
      setError(t('common.errors.MISSING_PASSWORD'));
      return;
    }
    setPending(true);
    setError(null);
    try {
      await signIn(normalized, password, remember);
      setLoginEmail(null);
      fermerLaParentheseAuth();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthScreen
      title={t('login.passwordTitle')}
      subtitle={lockedEmail === null ? t('login.subtitle') : undefined}>
      {/* ── L'ADRESSE EST UN CHAMP, TOUJOURS, ET C'EST UNE EXIGENCE TECHNIQUE ──
          Quand l'adresse arrivait de l'écran précédent, elle était rendue en
          `<Text>` dans une puce, avec un lien « Modifier » qui revenait en
          arrière. Lisible, et **inutilisable par un gestionnaire de mots de
          passe** : le trousseau iCloud comme celui de Google ont besoin d'un
          CHAMP identifiant dans le même formulaire pour apparier le couple, le
          proposer, et proposer de l'enregistrer. *Une adresse affichée n'est pas
          une adresse saisie.*

          Le champ pré-rempli répond aux deux besoins d'un coup : il est
          modifiable SUR PLACE (plus besoin de revenir en arrière) et il est
          reconnu comme identifiant. L'alternative du code reste offerte en bas
          de l'écran, donc personne n'est enfermé ici. */}
      <FieldLabel>{t('login.emailLabel')}</FieldLabel>
      <AuthTextField
        placeholder={t('login.emailPlaceholder')}
        autoCapitalize="none"
        // `username`, et PAS `email` : « email » annonce une adresse à saisir,
        // « username » annonce l'IDENTIFIANT d'un compte — c'est ce second mot
        // qui fait apparier l'adresse et le mot de passe.
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <FieldLabel
        right={
          <Pressable onPress={() => router.push('/password-forgot')} hitSlop={Spacing.one}>
            <Text style={[styles.forgotLink, { color: palette.teal }]}>{t('login.forgot')}</Text>
          </Pressable>
        }>
        {t('login.passwordLabel')}
      </FieldLabel>
      <PasswordInput
        placeholder={t('login.passwordPlaceholder')}
        // `current-password` dit « celui qu'il a déjà », pas « choisis-en un » :
        // sans quoi le gestionnaire propose d'en générer un neuf à la connexion.
        autoComplete="current-password"
        textContentType="password"
        // L'adresse est pré-remplie : le curseur va là où il reste à écrire.
        autoFocus={lockedEmail !== null}
        returnKeyType="done"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={onSubmit}
      />

      <AuthCheckbox
        checked={remember}
        onToggleAction={() => setRemember((v) => !v)}
        label={t('login.rememberLabel')}
        helper={t('login.rememberHelper')}
      />

      {error !== null && <AuthError message={error} />}

      <AuthCta label={t('login.submit')} onPressAction={onSubmit} pending={pending} />

      <TealLink
        label={codePending ? t('loginCode.sending') : t('loginCode.entry')}
        onPressAction={onDemanderUnCode}
        center
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  // D91 5A / D95 : un lien secondaire se désigne par sa COULEUR (le teal),
  // jamais par sa graisse. En gras, « Oublié ? » pesait plus lourd que le
  // libellé du champ qu'il accompagne.
  forgotLink: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: Font.medium,
  },
});
