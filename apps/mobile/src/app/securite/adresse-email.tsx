/**
 * adresse-email.tsx — changer l'adresse qui sert à se connecter (R24.7, D281)
 * ============================================================================
 * **ON MONTRAIT L'ADRESSE SANS OFFRIR DE LA CORRIGER.** La carte de compte de
 * Paramètres affiche `user.email` depuis toujours ; `POST /auth/me/email/request`
 * et `/confirm` n'étaient appelés par aucune ligne du mobile. Or la connexion
 * par code arrive dans cette boîte : *un membre qui perd l'accès à sa boîte perd
 * l'accès à son compte*, et le seul front capable de l'aider était celui qu'il
 * n'a pas sous la main.
 *
 * ── DEUX CODES À SIX CHIFFRES, DANS DEUX BOÎTES DIFFÉRENTES ─────────────────
 * C'est le piège de ce parcours, et il n'existe sur aucun autre écran :
 *
 *   ① le code de la **fenêtre sudo** part à l'adresse **ACTUELLE** — il prouve
 *      que c'est bien le propriétaire du compte qui demande le changement ;
 *   ② le code de **confirmation** part à la **NOUVELLE** adresse — il prouve
 *      qu'elle existe et qu'elle est à lui.
 *
 * Deux codes de même forme, à la même minute, dans deux boîtes. **Chaque écran
 * de saisie dit donc OÙ regarder**, et ce n'est pas une politesse : *un code
 * qu'on cherche dans la mauvaise boîte se lit comme un code qui n'est pas
 * arrivé* — exactement le faux bug du 11/12, où un code attendu dans Gmail
 * dormait dans Mailpit.
 *
 * ── CE QUE LE SUCCÈS ENTRAÎNE, ET QUI EST DIT AVANT ─────────────────────────
 * ① l'identifiant de connexion change ; ② **tous les autres appareils sont
 * déconnectés** ; ③ un avis part à l'**ANCIENNE** adresse — le seul signal qu'un
 * détournement de compte laisse à son propriétaire. *Un écran qui laisse
 * découvrir après coup qu'on a été déconnecté partout transforme une sécurité en
 * panne.*
 */

import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { CodeInput } from '@/components/code-input';
import { IdentityGate } from '@/components/identity-gate';
import { ChampDeSaisie } from '@/components/reglages/champ-de-saisie';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import {
  confirmerLeChangementDAdresse,
  demanderLeChangementDAdresse,
  demanderLeCodeSudo,
  verifierLeCodeSudo,
} from '@/lib/api/privacy.api';
import {
  ADRESSE_LONGUEUR_MAXIMALE,
  cEstDejaMonAdresse,
  cleDuRefus,
  cleDuRefusDeCode,
  demandeEnvoyable,
  suiteDuRefus,
  type EtapeDuChangement,
} from '@/lib/changer-mon-adresse';
import { codeEnvoyable } from '@/lib/fenetre-sudo';
import { revenir } from '@/lib/revenir';
import { useSession } from '@/lib/session-context';

function Contenu() {
  const t = useTranslations('tabs');
  const ta = useTranslations('auth');
  const theme = useTheme();
  const { user, rafraichir } = useSession();

  const [adresse, setAdresse] = useState('');
  const [etape, setEtape] = useState<EtapeDuChangement>('saisie');
  /** La porte sudo, comme dans `mot-de-passe.tsx` : un ÉTAT à part de l'étape,
   *  parce qu'elle peut s'ouvrir par-dessus la saisie sans la remplacer. */
  const [porteOuverte, setPorteOuverte] = useState(false);
  const [codeSudo, setCodeSudo] = useState('');
  const [codeDeConfirmation, setCodeDeConfirmation] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  /** Posé au succès : combien d'autres appareils ont été déconnectés. */
  const [fait, setFait] = useState<{ email: string; deconnectes: number } | null>(null);

  /**
   * La phrase d'un refus. **Les refus de CODE ne sont pas réécrits ici** :
   * `cleDuRefusDeCode` rend une clé complète de l'espace `auth`
   * (« otp.errors.OTP_EXPIRED »), qui sert six parcours depuis D97 — en écrire
   * une septième version aurait été la faute que D276 avait évitée.
   */
  const phraseDuRefus = useCallback(
    (code: string | null) => {
      const propre = cleDuRefus(code);
      if (propre !== 'erreurs.generic') return t(`adresseEmail.${propre}`);
      const cle = cleDuRefusDeCode(code);
      return cle === 'common.errors.generic' ? t('adresseEmail.erreurs.generic') : ta(cle);
    },
    [t, ta]
  );

  /** Ce qu'on fait d'un refus — et `SUDO_REQUIRED` ouvre la porte, il ne s'affiche pas (D83). */
  const traiterLeRefus = useCallback(
    async (erreur: unknown) => {
      // `'INCONNU'` et non `null` quand ce n'est pas une `ApiError` : *un silence
      // n'est pas un oui* (R18, les trois issues du rafraîchissement).
      const code = erreur instanceof ApiError ? erreur.code : 'INCONNU';
      const suite = suiteDuRefus(code);
      if (suite === 'ouvrirLaFenetre') {
        try {
          await demanderLeCodeSudo();
          setCodeSudo('');
          setPorteOuverte(true);
          setRefus(null);
        } catch {
          setRefus(t('adresseEmail.erreurs.generic'));
        }
        return;
      }
      if (suite === 'recommencer') {
        // La demande a expiré côté serveur : **le code en main ne vaut plus
        // rien.** On revient à la saisie — *laisser retaper un code devant une
        // demande expirée est une impasse, un cran plus loin.*
        setEtape('saisie');
        setCodeDeConfirmation('');
        setRefus(phraseDuRefus(code));
        return;
      }
      setRefus(phraseDuRefus(code));
    },
    [phraseDuRefus, t]
  );

  /** ① Demander : la nouvelle adresse part, un code arrive DANS CETTE BOÎTE-LÀ. */
  const demander = useCallback(async () => {
    if (!demandeEnvoyable(adresse, user?.email) || occupe) return;
    setOccupe(true);
    setRefus(null);
    try {
      await demanderLeChangementDAdresse(adresse.trim());
      setCodeDeConfirmation('');
      setEtape('code');
      setPorteOuverte(false);
    } catch (erreur) {
      await traiterLeRefus(erreur);
    } finally {
      setOccupe(false);
    }
  }, [adresse, occupe, traiterLeRefus, user?.email]);

  /** ② La porte sudo : le code de l'adresse ACTUELLE, puis la demande repart. */
  const ouvrirLaPorte = useCallback(async () => {
    if (!codeEnvoyable(codeSudo) || occupe) return;
    setOccupe(true);
    setRefus(null);
    try {
      await verifierLeCodeSudo(codeSudo);
      await demanderLeChangementDAdresse(adresse.trim());
      setCodeDeConfirmation('');
      setEtape('code');
      setPorteOuverte(false);
    } catch (erreur) {
      await traiterLeRefus(erreur);
    } finally {
      setOccupe(false);
    }
  }, [adresse, codeSudo, occupe, traiterLeRefus]);

  /** ③ Confirmer : le code de la NOUVELLE adresse. Aucune fenêtre sudo ici. */
  const confirmer = useCallback(async () => {
    if (!codeEnvoyable(codeDeConfirmation) || occupe) return;
    setOccupe(true);
    setRefus(null);
    try {
      const resultat = await confirmerLeChangementDAdresse(codeDeConfirmation);
      setFait({ email: resultat.email, deconnectes: resultat.revokedSessions });
      setEtape('change');
      // La session porte encore l'ANCIENNE adresse : sans ce rafraîchissement,
      // la carte de compte continuerait d'afficher ce qui n'est plus vrai.
      await rafraichir();
    } catch (erreur) {
      await traiterLeRefus(erreur);
    } finally {
      setOccupe(false);
    }
  }, [codeDeConfirmation, occupe, rafraichir, traiterLeRefus]);

  const palette = {
    card: theme.backgroundElement,
    border: theme.backgroundSelected,
    digit: theme.text,
  };

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
          <EnTeteDePage retour={t('adresseEmail.retour')} titre={t('adresseEmail.titre')} />

          {etape === 'change' && fait !== null ? (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('adresseEmail.faitTitre')}</ThemedText>
              <ThemedText type="small">{t('adresseEmail.faitCorps', { email: fait.email })}</ThemedText>
              {/* **LE COMPTE DES APPAREILS DÉCONNECTÉS EST SERVI, ET IL SE DIT.**
                  Le site le perd au typage (`account.api.ts` déclare `{ email }`
                  seul) alors que son changement de mot de passe l'affiche, vingt
                  lignes plus haut. *Un champ servi que le client ne déclare pas
                  est jeté au `JSON.parse`* (D102). */}
              <ThemedText type="small" themeColor="textSecondary">
                {fait.deconnectes > 0
                  ? t('adresseEmail.faitDeconnectes', { count: fait.deconnectes })
                  : t('adresseEmail.faitAucunAutre')}
              </ThemedText>
              <BoutonPrincipal libelle={t('adresseEmail.terminer')} onPressAction={() => revenir()} />
            </View>
          ) : (
            <>
              <ThemedText type="small" style={styles.intro}>
                {t('adresseEmail.intro', { email: user?.email ?? '' })}
              </ThemedText>
              {/* **LES TROIS CONSÉQUENCES, DITES AVANT LE PREMIER GESTE.** */}
              <ThemedText type="small" themeColor="textSecondary" style={styles.aide}>
                {t('adresseEmail.consequences')}
              </ThemedText>

              {etape === 'saisie' && !porteOuverte && (
                <View style={styles.bloc}>
                  <ChampDeSaisie
                    libelle={t('adresseEmail.champ')}
                    valeur={adresse}
                    onChangeAction={setAdresse}
                    exemple={t('adresseEmail.champExemple')}
                    autoComplete="email"
                    clavier="email"
                    maxLongueur={ADRESSE_LONGUEUR_MAXIMALE}
                    faute={
                      cEstDejaMonAdresse(adresse, user?.email)
                        ? t('adresseEmail.dejaLaTienne')
                        : undefined
                    }
                  />
                  <BoutonPrincipal
                    libelle={occupe ? t('adresseEmail.envoiEnCours') : t('adresseEmail.envoyerLeCode')}
                    onPressAction={() => void demander()}
                    desactive={!demandeEnvoyable(adresse, user?.email) || occupe}
                  />
                </View>
              )}

              {/* La porte sudo : le code arrive à l'adresse **ACTUELLE**. */}
              {porteOuverte && (
                <View style={styles.bloc}>
                  <ThemedText type="subtitle">{t('adresseEmail.sudoTitre')}</ThemedText>
                  <ThemedText type="small">
                    {t('adresseEmail.sudoCorps', { email: user?.email ?? '' })}
                  </ThemedText>
                  <CodeInput
                    value={codeSudo}
                    onChangeAction={setCodeSudo}
                    accessibilityLabel={t('adresseEmail.sudoTitre')}
                    palette={palette}
                    autofill
                    autoFocus
                  />
                  <BoutonPrincipal
                    libelle={t('adresseEmail.continuer')}
                    onPressAction={() => void ouvrirLaPorte()}
                    desactive={!codeEnvoyable(codeSudo) || occupe}
                  />
                </View>
              )}

              {/* La confirmation : le code arrive à la **NOUVELLE** adresse. */}
              {etape === 'code' && (
                <View style={styles.bloc}>
                  <ThemedText type="subtitle">{t('adresseEmail.codeTitre')}</ThemedText>
                  <ThemedText type="small">
                    {t('adresseEmail.codeCorps', { email: adresse.trim() })}
                  </ThemedText>
                  <CodeInput
                    value={codeDeConfirmation}
                    onChangeAction={setCodeDeConfirmation}
                    accessibilityLabel={t('adresseEmail.codeTitre')}
                    palette={palette}
                    autofill
                    autoFocus
                  />
                  <BoutonPrincipal
                    libelle={occupe ? t('adresseEmail.envoiEnCours') : t('adresseEmail.confirmer')}
                    onPressAction={() => void confirmer()}
                    desactive={!codeEnvoyable(codeDeConfirmation) || occupe}
                  />
                </View>
              )}

              {refus !== null && (
                <ThemedText
                  type="small"
                  style={[styles.refus, { color: theme.refus }]}
                  accessibilityRole="alert">
                  {refus}
                </ThemedText>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

export default function EcranDeLAdresseEmail() {
  // D104 1A — la sortie se passe à la PORTE : un visiteur voit la porte, jamais
  // le contenu, donc jamais le bouton qui s'y trouve.
  return (
    <IdentityGate destination="parametres" onDismiss={() => revenir()}>
      <Contenu />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  // D201 — le gabarit d'un écran poussé n'a qu'un domicile.
  contenu: { ...ContenuDePagePoussee },
  intro: { marginTop: Spacing.two },
  aide: { marginTop: Spacing.one },
  bloc: { marginTop: Spacing.four, gap: Spacing.two },
  refus: { marginTop: Spacing.three },
});
