/**
 * suppression-de-compte.tsx — effacer son compte, depuis l'app (D143 lot 3).
 * ==========================================================================
 * **Pourquoi cet écran existe** : règle **5.1.1(v)** de l'App Store — une app qui crée
 * des comptes doit permettre de les supprimer **depuis l'app**. Le serveur savait le
 * faire depuis D63, le site s'en servait, le téléphone n'avait aucun chemin vers lui.
 *
 * **QUATRE ÉTAPES, ET AUCUNE N'EST DÉCORATIVE** (l'ordre vit dans
 * `lib/suppression-de-compte.ts`, pas ici) :
 *   ① on DEMANDE au serveur si c'est possible — lui seul connaît les Deals en cours ;
 *   ② le membre écrit le mot ;
 *   ③ un code arrive par e-mail et ouvre la fenêtre sudo (D65, quinze minutes) ;
 *   ④ l'effacement part.
 *
 * **Le refus n'est pas une panne.** Un compte bloqué par un Deal en cours n'a rien de
 * cassé : l'écran NOMME chaque motif à partir de la liste fermée du contrat — « le front
 * les traduit, le serveur ne rédige pas ». Un motif hors liste est COMPTÉ sans être
 * affiché : montrer `RETENTION_HELD` à un membre, c'est le défaut de D83.
 *
 * **La session morte se dit** (D142) : un 401 ici ne devient pas « vérifie ta
 * connexion », il rend la porte d'identité comme partout ailleurs.
 */
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { CodeInput } from '@/components/code-input';
import { IdentityGate } from '@/components/identity-gate';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  demanderLeCodeSudo,
  effacerMonCompte,
  verifierLeCodeSudo,
  verifierLEffacement,
} from '@/lib/api/privacy.api';
import { ApiError } from '@/lib/api/client';
import { natureDeLEchec } from '@/lib/nature-de-l-echec';
import { useSession } from '@/lib/session-context';
import { revenir } from '@/lib/revenir';
import {
  confirmationCanonique,
  confirmationValide,
  etapeApresVerification,
  MOT_DE_CONFIRMATION,
  trierLesBloqueurs,
  type Bloqueur,
  type Etape,
} from '@/lib/suppression-de-compte';

import { ESPACE_ENTRE_BLOCS } from '@/lib/gabarit-de-reglages';
const LONGUEUR_DU_CODE = 6;

function Contenu() {
  const t = useTranslations('tabs');
  const theme = useTheme();
  const { signOut } = useSession();

  const [etape, setEtape] = useState<Etape>('verification');
  const [bloqueurs, setBloqueurs] = useState<{ connus: Bloqueur[]; inconnus: number }>({
    connus: [],
    inconnus: 0,
  });
  const [mot, setMot] = useState('');
  const [code, setCode] = useState('');
  const [echec, setEchec] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  const verifier = useCallback(async () => {
    setEchec(null);
    setEtape('verification');
    try {
      const reponse = await verifierLEffacement();
      const tries = trierLesBloqueurs(reponse.blockers ?? []);
      setBloqueurs(tries);
      setEtape(etapeApresVerification(reponse.blockers ?? []));
    } catch (erreur) {
      // D142 : un échec de session n'est pas une panne de réseau.
      // D142 : la nature se décide à UN endroit, et elle lit une FORME (un statut),
      // jamais une classe — c'est ce qui la garde chargeable par le harnais (A223).
      const nature = natureDeLEchec({ status: erreur instanceof ApiError ? erreur.status : null });
      setEchec(nature === 'session' ? 'session' : 'panne');
      setEtape('bloque');
    }
  }, []);

  useEffect(() => {
    void verifier();
  }, [verifier]);

  const demanderLeCode = useCallback(async () => {
    setOccupe(true);
    setEchec(null);
    try {
      await demanderLeCodeSudo();
      setEtape('code');
    } catch {
      setEchec('panne');
    } finally {
      setOccupe(false);
    }
  }, []);

  const effacer = useCallback(async () => {
    const confirmation = confirmationCanonique(mot);
    // Garde-fou : la forme canonique est la SEULE chose qui parte au serveur.
    if (confirmation === null) return;
    setOccupe(true);
    setEchec(null);
    try {
      await verifierLeCodeSudo(code);
      await effacerMonCompte(confirmation);
      setEtape('fait');
      // Le compte n'existe plus : la session locale non plus.
      await signOut();
    } catch (erreur) {
      const nature = natureDeLEchec({ status: erreur instanceof ApiError ? erreur.status : null });
      setEchec(nature === 'session' ? 'session' : 'panne');
    } finally {
      setOccupe(false);
    }
  }, [code, mot, signOut]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.enTete}>
          <EnTeteDePage retour={t('suppression.retour')} titre={t('suppression.titre')} />
        </View>

        <View style={styles.contenu}>
          <ThemedText type="small" style={styles.intro}>
            {t('suppression.intro')}
          </ThemedText>

          {etape === 'verification' && (
            <View style={styles.attente}>
              <ActivityIndicator />
              <ThemedText type="small">{t('suppression.verification')}</ThemedText>
            </View>
          )}

          {etape === 'bloque' && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">
                {echec === null ? t('suppression.bloqueTitre') : t('suppression.echecTitre')}
              </ThemedText>
              {echec === null && (
                <>
                  <ThemedText type="small">{t('suppression.bloqueIntro')}</ThemedText>
                  {bloqueurs.connus.map((bloqueur) => (
                    <ThemedText key={bloqueur} type="small" style={styles.puce}>
                      {`• ${t(`suppression.bloqueurs.${bloqueur}`)}`}
                    </ThemedText>
                  ))}
                  {bloqueurs.inconnus > 0 && (
                    <ThemedText type="small" style={styles.puce}>
                      {t('suppression.bloqueAutre', { count: bloqueurs.inconnus })}
                    </ThemedText>
                  )}
                </>
              )}
              {echec !== null && (
                <Pressable onPress={() => void verifier()} accessibilityRole="button">
                  <ThemedText type="linkPrimary">{t('suppression.echecReessayer')}</ThemedText>
                </Pressable>
              )}
            </View>
          )}

          {etape === 'confirmation' && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('suppression.confirmationTitre')}</ThemedText>
              <ThemedText type="small">
                {t('suppression.confirmationIntro', { mot: MOT_DE_CONFIRMATION })}
              </ThemedText>
              <TextInput
                value={mot}
                onChangeText={setMot}
                autoCapitalize="characters"
                autoCorrect={false}
                accessibilityLabel={t('suppression.confirmationChamp')}
                style={[styles.champ, { borderColor: theme.backgroundElement, color: theme.text }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !confirmationValide(mot) || occupe }}
                disabled={!confirmationValide(mot) || occupe}
                onPress={() => void demanderLeCode()}>
                <ThemedText type="linkPrimary">{t('suppression.continuer')}</ThemedText>
              </Pressable>
            </View>
          )}

          {etape === 'code' && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('suppression.codeTitre')}</ThemedText>
              <ThemedText type="small">{t('suppression.codeIntro')}</ThemedText>
              <CodeInput
                value={code}
                onChangeAction={setCode}
                accessibilityLabel={t('suppression.codeTitre')}
                palette={{ card: theme.backgroundElement, border: theme.backgroundSelected, digit: theme.text }}
                autofill
                autoFocus
              />
              {echec === 'session' && (
                <ThemedText type="small">{t('suppression.sessionExpiree')}</ThemedText>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: code.length < LONGUEUR_DU_CODE || occupe }}
                disabled={code.length < LONGUEUR_DU_CODE || occupe}
                onPress={() => void effacer()}>
                <ThemedText type="linkPrimary">
                  {occupe ? t('suppression.enCours') : t('suppression.effacer')}
                </ThemedText>
              </Pressable>
              <Pressable onPress={() => void demanderLeCode()} accessibilityRole="button">
                <ThemedText type="small">{t('suppression.codeRenvoyer')}</ThemedText>
              </Pressable>
            </View>
          )}

          {etape === 'fait' && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('suppression.faitTitre')}</ThemedText>
              <ThemedText type="small">{t('suppression.faitIntro')}</ThemedText>
              <Pressable onPress={() => router.replace('/welcome')} accessibilityRole="button">
                <ThemedText type="linkPrimary">{t('suppression.faitBouton')}</ThemedText>
              </Pressable>
            </View>
          )}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

/**
 * L'écran est POUSSÉ (D104) : la porte d'identité porte sa sortie, sinon un visiteur
 * déconnecté verrait la porte sans aucun moyen de revenir.
 */
export default function SuppressionDeCompte() {
  return (
    <IdentityGate onDismiss={() => revenir()}>
      <Contenu />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  enTete: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },
  /**
   * D201 — le gabarit partagé, et DEUX écarts nommés : cet écran ne défile pas
   * (son contenu remplit la hauteur, d'où `flex: 1`) et il n'a donc pas de pied
   * à réserver. Sa coiffe est plus haute parce que son titre est la première
   * chose qu'on lit — *un avertissement ne se glisse pas sous un retour.*
   */
  contenu: {
    ...ContenuDePagePoussee,
    flex: 1,
    gap: ESPACE_ENTRE_BLOCS,
    paddingTop: Spacing.four,
    paddingBottom: 0,
  },
  intro: { opacity: 0.8 },
  attente: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.six },
  bloc: { gap: Spacing.two },
  puce: { opacity: 0.9 },
  champ: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
});
