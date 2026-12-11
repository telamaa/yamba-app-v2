/**
 * securite/mot-de-passe.tsx — changer son mot de passe en natif (R24.1, D276)
 * ================================================================================
 * **LE TÉLÉPHONE SAVAIT RÉINITIALISER UN MOT DE PASSE, PAS LE CHANGER.** L'app
 * menait le parcours « oublié » en entier et n'appelait jamais
 * `POST /auth/me/password`. Un membre qui CONNAÎT son mot de passe devait donc
 * passer par « je l'ai oublié », c'est-à-dire par un code e-mail.
 *
 * *Le chemin de secours servait de chemin normal* — et le chemin normal existait
 * côté serveur depuis D65.
 *
 * ── CE QUE LE SERVEUR DEMANDE, ET CE QU'IL NE DEMANDE PAS ───────────────────
 * Il exige la **fenêtre sudo**, et **pas l'ancien mot de passe** : sudo a déjà
 * revérifié l'identité par code, et redemander l'ancien secret serait une
 * seconde preuve de la même chose. Il refuse aussi de **réutiliser** le mot de
 * passe courant.
 *
 * ── CE QU'IL FAIT ET QUE L'ÉCRAN DOIT DIRE ──────────────────────────────────
 * Il **révoque toutes les autres sessions** et rend leur compte. *Un changement
 * de secret qui laisse vivre les autres sessions n'a rien changé* — et c'est une
 * conséquence que le membre doit lire, pas découvrir : on la lui annonce AVANT,
 * et on lui dit COMBIEN après.
 *
 * La session de cet appareil survit, sinon on se déconnecterait en sécurisant
 * son compte.
 *
 * ── RIEN N'EST RÉÉCRIT ICI ──────────────────────────────────────────────────
 * Les règles de robustesse viennent de `lib/password-rules.ts` (déjà là, avec sa
 * fiche et sa parité face au site), l'indicateur de
 * `components/auth/password-strength-meter.tsx`, et la règle de la porte sudo de
 * `lib/porte-sudo.ts`. **Aucune quatrième copie.**
 */
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { AuthError, FieldLabel } from '@/components/auth/auth-kit';
import { CodeInput } from '@/components/code-input';
import { PasswordInput } from '@/components/auth/password-input';
import { PasswordStrengthMeter } from '@/components/auth/password-strength-meter';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import { revenir } from '@/lib/revenir';
import { changerMonMotDePasse, demanderLeCodeSudo, verifierLeCodeSudo } from '@/lib/api/privacy.api';
import { getPasswordChecks, isPasswordValid } from '@/lib/password-rules';
import { cleDuRefus, codeEnvoyable, suiteDuGeste } from '@/lib/fenetre-sudo';
import { useSession } from '@/lib/session-context';

/**
 * Les refus de robustesse, tels que `password-rules.ts` du serveur les lève.
 * Liste **fermée** et recopiée à dessein : un module de règles serveur ne
 * s'importe pas depuis le téléphone (frontière de projet, D93). Une fiche la
 * confronte au fichier du serveur — *une liste recopiée sans garde dérive.*
 */
const REFUS_DU_MOT_DE_PASSE: readonly string[] = [
  'PASSWORD_REQUIRED',
  'PASSWORD_TOO_SHORT',
  'PASSWORD_NO_LOWERCASE',
  'PASSWORD_NO_UPPERCASE',
  'PASSWORD_NO_DIGIT',
  'PASSWORD_NO_SPECIAL',
  'PASSWORD_LOOKS_LIKE_DATE',
  'PASSWORD_PREDICTABLE',
  'PASSWORD_CONTAINS_PERSONAL_INFO',
];

export default function MotDePasseScreen() {
  const t = useTranslations('tabs');
  const ta = useTranslations('auth');
  const theme = useTheme();
  const { user } = useSession();

  const [motDePasse, setMotDePasse] = useState('');
  const [code, setCode] = useState('');
  const [porteOuverte, setPorteOuverte] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const [fait, setFait] = useState<number | null>(null);

  /**
   * Le contexte des règles : un mot de passe ne doit pas contenir le nom ni
   * l'adresse de son porteur. C'est la MÊME vérification que fait le serveur
   * (`validatePasswordStrength`) — on ne lui pose pas une question dont on
   * connaît la réponse.
   */
  const contexte = useMemo(
    () => ({
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      email: user?.email ?? '',
    }),
    [user]
  );

  const valide = isPasswordValid(getPasswordChecks(motDePasse, contexte));

  /** Le geste, relancé tel quel après l'ouverture de la porte. */
  const envoyer = useCallback(async () => {
    const { revokedSessions } = await changerMonMotDePasse(motDePasse);
    setFait(revokedSessions);
    setMotDePasse('');
    setCode('');
    setPorteOuverte(false);
  }, [motDePasse]);

  const essayer = useCallback(async () => {
    if (occupe || !valide) return;
    setOccupe(true);
    setRefus(null);
    try {
      await envoyer();
    } catch (erreur) {
      const suite = suiteDuGeste(erreur instanceof ApiError ? erreur.code : 'INCONNU');
      if (suite.suite === 'ouvrirLaFenetre') {
        // On n'affiche PAS « sudo requis » : on ouvre la porte (D83).
        try {
          await demanderLeCodeSudo();
          setPorteOuverte(true);
        } catch {
          setRefus(t('motDePasse.erreurGenerique'));
        }
        return;
      }
      setRefus(messageDuRefus(suite.suite === 'refus' ? suite.code : null));
    } finally {
      setOccupe(false);
    }
  }, [occupe, valide, envoyer, t]);

  const confirmer = useCallback(async () => {
    if (occupe || !codeEnvoyable(code)) return;
    setOccupe(true);
    setRefus(null);
    try {
      await verifierLeCodeSudo(code);
      await envoyer();
    } catch (erreur) {
      setRefus(messageDuRefus(erreur instanceof ApiError ? erreur.code : null));
    } finally {
      setOccupe(false);
    }
  }, [occupe, code, envoyer]);

  /**
   * Le message d'un refus, depuis son CODE — jamais depuis son message : la
   * surface d'API est en anglais (D96). Deux familles, deux sources :
   *
   *  • les refus du MOT DE PASSE (`PASSWORD_*`, la liste fermée de
   *    `password-rules.ts` côté serveur) ont leurs mots ici ;
   *  • les refus du CODE passent par `cleDuRefus`, qui rend une clé de
   *    `otp.errors.*` — **les phrases existent déjà** et servent les cinq
   *    parcours d'auth depuis D97. *Une source de vérité que l'on n'importe pas
   *    est un commentaire* (D110) : les réécrire ici en ferait une sixième.
   *
   * Un code inconnu tombe sur une phrase générique plutôt que de montrer un
   * identifiant technique (D83).
   */
  function messageDuRefus(codeDuRefus: string | null): string {
    if (codeDuRefus !== null && REFUS_DU_MOT_DE_PASSE.includes(codeDuRefus)) {
      return t(`motDePasse.refus.${codeDuRefus}`);
    }
    // `cleDuRefus` rend une clé COMPLÈTE de l'espace `auth` (ex. « otp.errors.OTP_EXPIRED »).
    const cle = cleDuRefus(codeDuRefus);
    return cle === 'common.errors.generic' ? t('motDePasse.erreurGenerique') : ta(cle);
  }

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView edges={['top']}>
        <EnTeteDePage titre={t('motDePasse.titre')} retour={t('clefs.titre')} repli="/securite" />
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.zone} keyboardShouldPersistTaps="handled">
        {fait !== null ? (
          <View style={styles.bloc}>
            <ThemedText type="subtitle">{t('motDePasse.fait')}</ThemedText>
            {/* COMBIEN de sessions sont tombées : le membre doit le lire, pas le
                deviner. Zéro est une information aussi — il n'en avait aucune. */}
            <ThemedText type="small" themeColor="textSecondary">
              {t('motDePasse.sessionsRevoquees', { count: fait })}
            </ThemedText>
            <BoutonPrincipal
              libelle={t('motDePasse.revenir')}
              onPressAction={() => revenir('/securite')}
              style={styles.action}
            />
          </View>
        ) : porteOuverte ? (
          <View style={styles.bloc}>
            <ThemedText type="subtitle">{t('motDePasse.codeTitre')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('motDePasse.codeAide')}
            </ThemedText>
            {/* `CodeInput`, comme `securite/index.tsx` et
                `suppression-de-compte.tsx` : un code à six chiffres n'est pas un
                secret à masquer, il se RELIT. Et il arrive par e-mail, donc il se
                COLLE (`autofill`) plutôt qu'il se dicte. */}
            <CodeInput
              value={code}
              onChangeAction={setCode}
              accessibilityLabel={t('motDePasse.codeChamp')}
              palette={{ card: theme.backgroundElement, border: theme.backgroundSelected, digit: theme.text }}
              autofill
              autoFocus
            />
            {refus !== null ? <AuthError message={refus} /> : null}
            <BoutonPrincipal
              libelle={t('motDePasse.confirmer')}
              enCours={occupe}
              onPressAction={() => void confirmer()}
              style={styles.action}
            />
          </View>
        ) : (
          <View style={styles.bloc}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('motDePasse.aide')}
            </ThemedText>
            {/* La conséquence est annoncée AVANT le geste : les autres sessions
                tomberont. On ne la découvre pas après. */}
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              {t('motDePasse.avertissementSessions')}
            </ThemedText>
            <FieldLabel>{t('motDePasse.champ')}</FieldLabel>
            <PasswordInput
              autoComplete="new-password"
              textContentType="newPassword"
              autoFocus
              returnKeyType="done"
              value={motDePasse}
              onChangeText={setMotDePasse}
              onSubmitEditing={() => void essayer()}
            />
            <PasswordStrengthMeter password={motDePasse} context={contexte} />
            {refus !== null ? <AuthError message={refus} /> : null}
            <BoutonPrincipal
              libelle={t('motDePasse.enregistrer')}
              enCours={occupe}
              onPressAction={() => void essayer()}
              style={styles.action}
            />
          </View>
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
  },
  bloc: { paddingHorizontal: Spacing.four, gap: Spacing.two, paddingTop: Spacing.two },
  action: { marginTop: Spacing.two },
});
