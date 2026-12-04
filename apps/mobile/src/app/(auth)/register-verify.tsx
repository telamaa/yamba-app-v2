/**
 * (auth)/register-verify.tsx — le code d'inscription (A208, refonte sur
 * captures).
 * =====================================================================
 * L'écran « Vérification du code » du site pour le parcours d'inscription.
 * Le serveur n'ouvre PAS de session à la vérification : le mot de passe
 * encore en mémoire du parcours permet de CHAÎNER la connexion ; tout
 * échec du chaînage retombe sur la connexion préremplie « compte activé ».
 * Étape morte côté serveur (pending 30 min / jeton 15 min expirés) : un
 * état dédié propose de recommencer — jamais un code d'erreur brut.
 *
 * D92 1A — l'écran ne porte plus de badge « Vérification sécurisée » : un
 * signal de confiance nomme un tiers ou un fait vérifiable, sinon il ne dit
 * rien (règle 1A de D91, que cet écran-ci n'avait pas encore reçue).
 */
import { router } from 'expo-router';
import { useState } from 'react';

import { useTranslations } from 'use-intl';

import { AuthFailureView } from '@/components/auth/auth-kit';
import { AuthScreen } from '@/components/auth/auth-screen';
import { OtpVerifyView } from '@/components/auth/otp-verify-view';
import {
  cancelRegistration,
  resendRegistrationOtp,
  verifyRegistrationOtp,
} from '@/lib/api/auth.api';
import {
  getPendingRegistration,
  setLoginPrefill,
  setPendingRegistration,
} from '@/lib/auth-flow-state';
import { fermerLaParentheseAuth } from '@/lib/parenthese-auth';
import { useSession } from '@/lib/session-context';
import { revenir } from '@/lib/revenir';

const FATAL_CODES = new Set(['REGISTRATION_EXPIRED', 'VERIFICATION_EXPIRED']);

export default function RegisterVerifyScreen() {
  const t = useTranslations('auth');
  const { signIn } = useSession();
  const [expired, setExpired] = useState(false);
  /** D157 1E — l'échéance que le SERVEUR a posée pour le code en cours. */
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const pendingRegistration = getPendingRegistration();

  // Arrivée sans parcours en cours (processus relancé) ou étape expirée :
  // l'écran le dit et propose de reprendre.
  if (pendingRegistration === null || expired) {
    return (
      <AuthScreen title="">
        <AuthFailureView
          title={t('failure.title')}
          body={expired ? t('otp.registrationExpired') : t('otp.flowLost')}
          ctaLabel={t('otp.restartRegister')}
          onRetryAction={() => {
            setPendingRegistration(null);
            router.navigate('/register');
          }}
        />
      </AuthScreen>
    );
  }

  const onVerify = async (otp: string) => {
    await verifyRegistrationOtp(pendingRegistration.verificationToken, otp);
    const { email, password } = pendingRegistration;
    setPendingRegistration(null);
    if (password !== null) {
      // Le login chaîné : un échec ici (réseau…) retombe sur l'écran de
      // connexion prérempli — jamais un compte activé bloqué sur un écran.
      try {
        await signIn(email, password);
        fermerLaParentheseAuth();
        return;
      } catch {
        // continue vers la connexion préremplie
      }
    }
    setLoginPrefill({ email, notice: 'accountVerified' });
    router.navigate('/login');
  };

  const onResend = async () => {
    const { verificationToken, expiresAt } = await resendRegistrationOtp(
      pendingRegistration.verificationToken
    );
    setPendingRegistration({ ...pendingRegistration, verificationToken });
    // D157 1E — la nouvelle échéance vient du serveur, pas d'un compte de 600 s
    // relancé depuis l'horloge du téléphone.
    if (expiresAt) setExpiresAt(expiresAt);
  };

  const onRestart = () => {
    // Meilleur effort : le pending Redis expirera de lui-même.
    void cancelRegistration(pendingRegistration.verificationToken).catch(() => undefined);
    setPendingRegistration(null);
    revenir();
  };

  return (
    <AuthScreen title={t('otp.title')} subtitle={t('otp.sentTo')}>
      <OtpVerifyView
        expiresAt={expiresAt}
        email={pendingRegistration.email}
        onVerifyAction={onVerify}
        onResendAction={onResend}
        onFatalCodeAction={(code) => {
          if (!FATAL_CODES.has(code)) return false;
          setExpired(true);
          return true;
        }}
        restartLabel={t('otp.changeEmail')}
        onRestartAction={onRestart}
      />
    </AuthScreen>
  );
}
