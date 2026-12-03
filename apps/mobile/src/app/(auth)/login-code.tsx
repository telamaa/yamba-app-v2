/**
 * (auth)/login-code.tsx — se connecter par code e-mail, sur le téléphone (D158, PR 3)
 * ====================================================================================
 * **C'est un POINT D'ENTRÉE, pas un composant.** L'écran de saisie à six cases existe
 * depuis A208 et sert déjà l'inscription et le mot de passe oublié (`OtpVerifyView`,
 * fusionné en un seul exemplaire par D97). En écrire un sixième serait la dérive que ce
 * dépôt repaie ; cet écran branche donc le parcours de connexion sur celui qui existe.
 *
 * ── CE QUE CET ÉCRAN NE DÉCIDE PAS ─────────────────────────────────────────────────────
 * · **Les compteurs** (expiration, renvoi, verrou) : `OtpVerifyView` les tient déjà, à
 *   partir de l'`expiresAt` que le SERVEUR a posé (D157 1E) — l'horloge du téléphone ne
 *   fait donc pas mentir le décompte.
 * · **Le classement des refus** : `lib/login-code-refus.ts`, pur et éprouvé. Une règle
 *   écrite dans l'écran qui s'en sert ne protège que cet écran (D93).
 * · **La session** : `adopterLesJetons`, exactement comme la connexion tierce (D144). La
 *   vérification rend le corps de `/auth/login` au champ près — *deux chemins qui ouvrent
 *   la même session doivent la peupler de la même façon* (D158 1I).
 *
 * ── CE QU'IL DIT, ET CE QU'IL NE DIT PAS ───────────────────────────────────────────────
 * Le sous-titre est celui du parcours « mot de passe oublié » : **« si un compte
 * existe »**. Il n'y a aucun moyen de savoir ici si l'adresse en a un — le serveur répond
 * la même chose dans les deux cas, délai compris (D158 1B) — et prétendre le contraire
 * serait mentir à l'écran de ce que le serveur refuse de dire.
 *
 * Un compte **suspendu**, lui, reçoit son code et se fait refuser la session APRÈS
 * (D158 1C) : l'écran sort alors de la salle d'attente, parce que retaper un code juste
 * devant un compte suspendu est une impasse déguisée en formulaire.
 */
import { router } from 'expo-router';
import { useState } from 'react';

import { useTranslations } from 'use-intl';

import { AuthError, AuthFailureView } from '@/components/auth/auth-kit';
import { AuthScreen } from '@/components/auth/auth-screen';
import { OtpVerifyView } from '@/components/auth/otp-verify-view';
import { resendLoginCode, verifyLoginCode } from '@/lib/api/auth.api';
import { ApiError } from '@/lib/api/client';
import { getPendingLoginCode, setPendingLoginCode } from '@/lib/auth-flow-state';
import { cleDeRefus, estFatal } from '@/lib/login-code-refus';
import { fermerLaParentheseAuth } from '@/lib/parenthese-auth';
import { useSession } from '@/lib/session-context';

export default function LoginCodeScreen() {
  const t = useTranslations('auth');
  const { adopterLesJetons } = useSession();
  const pending = getPendingLoginCode();
  /** D157 1E — l'échéance du code EN COURS ; un renvoi la remplace. */
  const [expiresAt, setExpiresAt] = useState<string | null>(pending?.expiresAt ?? null);
  /** Un refus qui termine le parcours (compte suspendu) : on quitte la salle d'attente. */
  const [fatal, setFatal] = useState<string | null>(null);
  /** Un refus qui n'est ni fatal ni du ressort de la saisie (quota réseau). */
  const [erreur, setErreur] = useState<string | null>(null);

  // Arrivée sans parcours en cours (processus relancé) : on le dit et on propose de
  // reprendre, jamais un écran vide ni un code d'erreur brut.
  if (pending === null || fatal !== null) {
    return (
      <AuthScreen title="">
        <AuthFailureView
          title={t('failure.title')}
          body={fatal ?? t('otp.flowLost')}
          ctaLabel={t('loginCode.restart')}
          onRetryAction={() => {
            setPendingLoginCode(null);
            router.navigate('/login');
          }}
        />
      </AuthScreen>
    );
  }

  const messageDuRefus = (err: unknown): string => {
    if (!(err instanceof ApiError)) return t('common.errors.network');
    const cle = cleDeRefus(err.code);
    // Un code hors de la liste fermée ne s'affiche JAMAIS tel quel : un identifiant
    // technique sous les yeux de l'Expéditeur est le défaut D83.
    return cle === null ? t('loginCode.errors.generic') : t(cle);
  };

  const onVerify = async (otp: string) => {
    setErreur(null);
    try {
      const { tokens } = await verifyLoginCode(pending.email, otp, pending.rememberMe);
      setPendingLoginCode(null);
      await adopterLesJetons(tokens);
      fermerLaParentheseAuth();
    } catch (err) {
      if (err instanceof ApiError && estFatal(err.code)) {
        setFatal(messageDuRefus(err));
        return;
      }
      // Tout le reste remonte à `OtpVerifyView`, qui sait dire un code faux, invalidé,
      // expiré ou verrouillé — avec ses essais restants et son compte à rebours.
      throw err;
    }
  };

  const onResend = async () => {
    setErreur(null);
    try {
      const { expiresAt: nouvelle } = await resendLoginCode(pending.email);
      setPendingLoginCode({ ...pending, expiresAt: nouvelle });
      setExpiresAt(nouvelle);
    } catch (err) {
      // Le quota par IP (D158 1F) n'est ni le code ni le compte : le dire autrement ferait
      // croire à une faute qu'on n'a pas commise.
      setErreur(messageDuRefus(err));
      throw err;
    }
  };

  return (
    <AuthScreen title={t('loginCode.title')} subtitle={t('otp.sentToIfExists')}>
      {erreur !== null && <AuthError message={erreur} />}
      <OtpVerifyView
        email={pending.email}
        expiresAt={expiresAt}
        onVerifyAction={onVerify}
        onResendAction={onResend}
        restartLabel={t('otp.changeEmail')}
        onRestartAction={() => {
          setPendingLoginCode(null);
          router.back();
        }}
      />
    </AuthScreen>
  );
}
