/**
 * ma-version.tsx — donner sa version dans un litige (R24.6, D280)
 * ===============================================================
 * **ÊTRE ARBITRÉ SANS ÊTRE ENTENDU.** Un litige se tranche sur ce qu'écrivent
 * les deux parties : l'Expéditeur en l'ouvrant, le Voyageur en répondant. Le
 * téléphone savait OUVRIR un litige (`shipment/[id]/report.tsx`) et pas y
 * RÉPONDRE — `POST /deals/:id/dispute/statement` n'était appelé par aucune
 * ligne du mobile.
 *
 * ── CETTE ROUTE EST AU VOYAGEUR, ET L'ÉNONCÉ DU BACKLOG DISAIT LE CONTRAIRE ──
 * R24.6 annonçait « un Voyageur **ou un Expéditeur** ne peut pas s'expliquer ».
 * Le service refuse `CARRIER_ONLY` (403) à quiconque n'est pas le Voyageur.
 * *Un énoncé qui nomme mal l'acteur fait chercher une fonction au mauvais
 * endroit* — lu dans le serveur avant d'écrire une ligne (D280 1A).
 *
 * ── CE QUE CET ÉCRAN NE DÉCIDE PAS ──────────────────────────────────────────
 * **Le droit de répondre.** Il vient de `canRespond`, servi — le contrat
 * l'écrit : « *the front reflects, never decides* ». Et le délai de réponse est
 * un **paramètre de plateforme** (`dispute.responseDelayHours`, D62) : *recopier
 * un délai réglable côté client, c'est inventer une seconde vérité qui ne saura
 * jamais qu'elle a changé.* On arrive donc ici depuis le détail du deal, qui
 * n'ouvre la porte que sur `aEcrire`, et le serveur retranche si besoin.
 *
 * ── ZÉRO NOUVELLE COPIE ─────────────────────────────────────────────────────
 * Les trois bornes (50 / 2 000 / 5 photos), `describeDescription`, l'étagère de
 * photos et `reportFailureKey` viennent de `lib/report-form.ts`, qui les tient
 * déjà pour l'ouverture d'un litige ; `uploadDisputePhoto` téléverse dans le
 * dossier ImageKit **du site** (`/deals/dispute`). *Une source de vérité que
 * l'on n'importe pas est un commentaire* (D110) — et le site, lui, a recopié ces
 * trois nombres en littéraux locaux (D280 1D, défaut nommé non corrigé ici).
 */

import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { IdentityGate } from '@/components/identity-gate';
import { PhotoShelf } from '@/components/photo-shelf';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { usePhotos, type SourcePhoto } from '@/hooks/use-photos';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import { deposerMaVersion } from '@/lib/api/dispute.api';
import { PHOTO_MAX_MB, uploadDisputePhoto } from '@/lib/api/upload.api';
import {
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  PHOTOS_MAX,
  describeDescription,
  reportFailureKey,
  versionEnvoyable,
} from '@/lib/report-form';
import { televersementEnCours } from '@/lib/photos';
import { revenir } from '@/lib/revenir';

function Contenu({ dealId }: { dealId: string }) {
  const t = useTranslations('myDeals');
  const theme = useTheme();
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** Posé une fois l'envoi accepté : l'écran ne redevient jamais un formulaire. */
  const [ticket, setTicket] = useState<string | null>(null);
  const [permissionRefusee, setPermissionRefusee] = useState<SourcePhoto | null>(null);

  const { photos, choisir, retirer, reessayer } = usePhotos({
    max: PHOTOS_MAX,
    televerser: uploadDisputePhoto,
    onRefus: setPermissionRefusee,
  });

  /**
   * Un refus de permission est une impasse SYSTÈME, que le Voyageur ne peut
   * lever que dans les réglages du téléphone : il se dit en `Alert`, pas en
   * message d'écran (D211) — un message en ligne demanderait de corriger quelque
   * chose sur cet écran, où il n'y a rien à corriger.
   */
  useEffect(() => {
    if (permissionRefusee === null) return;
    const camera = permissionRefusee === 'camera';
    Alert.alert(
      t(camera ? 'version.photos.cameraDeniedTitle' : 'version.photos.permissionTitle'),
      t(camera ? 'version.photos.cameraDeniedBody' : 'version.photos.permissionBody')
    );
    setPermissionRefusee(null);
  }, [permissionRefusee, t]);

  const compteur = describeDescription(texte);
  const envoyable = versionEnvoyable(texte, photos) && !envoi;

  const envoyer = useCallback(async () => {
    if (!versionEnvoyable(texte, photos) || envoi) return;
    setEnvoi(true);
    setMessage(null);
    try {
      const resultat = await deposerMaVersion(dealId, {
        statement: texte.trim(),
        // Les photos sont DÉJÀ en ligne (téléversées à la sélection) : seules
        // leurs URL voyagent (D42). `versionEnvoyable` garantit qu'aucune n'est
        // encore en vol — sinon on enverrait un tableau incomplet.
        photoUrls: photos.map((p) => p.url).filter((url): url is string => url !== null),
      });
      setTicket(resultat.ticketNumber);
    } catch (erreur) {
      // `reportFailureKey` connaît déjà `CARRIER_ONLY` et
      // `TRANSITION_NOT_ALLOWED` : **une seule table de refus pour les deux
      // formulaires de litige.**
      const cle = reportFailureKey(
        erreur instanceof ApiError ? erreur.code : null,
        erreur instanceof ApiError ? erreur.status : 0
      );
      setMessage(t(`version.erreurs.${cle}`));
    } finally {
      setEnvoi(false);
    }
  }, [dealId, envoi, photos, t, texte]);

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
          <EnTeteDePage retour={t('version.retour')} titre={t('version.titre')} />

          {/* **UNE VERSION DÉPOSÉE NE SE REDÉPOSE PAS.** Le serveur refuse le
              second envoi (`TRANSITION_NOT_ALLOWED`) ; l'écran ne redevient pas
              un formulaire, il confirme — *un formulaire réaffiché après un
              envoi réussi invite à l'envoyer deux fois.* */}
          {ticket !== null ? (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('version.envoyeeTitre')}</ThemedText>
              <ThemedText type="small">{t('version.envoyeeCorps', { ticket })}</ThemedText>
              <BoutonPrincipal
                libelle={t('version.retourAuDeal')}
                onPressAction={() => revenir(`/deal/${dealId}`)}
              />
            </View>
          ) : (
            <>
              <ThemedText type="small" style={styles.intro}>
                {t('version.intro')}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.aide}>
                {t('version.aide')}
              </ThemedText>

              <View style={styles.bloc}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t('version.champTitre')}
                </ThemedText>
                <TextInput
                  value={texte}
                  onChangeText={setTexte}
                  multiline
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  placeholder={t('version.champExemple')}
                  placeholderTextColor={theme.textSecondary}
                  style={[
                    styles.saisie,
                    { color: theme.text, backgroundColor: theme.backgroundElement },
                  ]}
                  accessibilityLabel={t('version.champTitre')}
                />
                {/* Le compteur vient de `describeDescription`, qui TRIME avant
                    de mesurer — parce que le contrat trime. Compter les espaces
                    donnerait un compteur vert et un refus 400. */}
                <ThemedText type="small" themeColor="textSecondary">
                  {compteur.full
                    ? t('version.champPlein', { max: DESCRIPTION_MAX_LENGTH })
                    : compteur.ok
                      ? t('version.champOk', { count: compteur.length })
                      : t('version.champManque', {
                          count: compteur.missing,
                          min: DESCRIPTION_MIN_LENGTH,
                        })}
                </ThemedText>
              </View>

              <View style={styles.bloc}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t('version.photosTitre')}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('version.photosAide', { max: PHOTOS_MAX, maxMb: PHOTO_MAX_MB })}
                </ThemedText>
                <PhotoShelf
                  photos={photos}
                  max={PHOTOS_MAX}
                  textes={{
                    ajouter: t('version.photos.add'),
                    prendre: t('version.photos.camera'),
                    photothèque: t('version.photos.library'),
                    annuler: t('version.photos.cancel'),
                    retirer: t('version.photos.remove'),
                    reessayer: t('version.photos.retry'),
                    /* Le code d'échec est traduit ICI : ImageKit répondrait en
                       anglais, et son message n'est pas pour le Voyageur. */
                    echec: (code) => t(`version.photos.errors.${code}`, { maxMb: PHOTO_MAX_MB }),
                  }}
                  onChoisirAction={(source) => void choisir(source)}
                  onRetirerAction={retirer}
                  onReessayerAction={reessayer}
                />
                {televersementEnCours(photos) ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('version.photosEnVol')}
                  </ThemedText>
                ) : null}
              </View>

              {message !== null && (
                <ThemedText
                  type="small"
                  style={[styles.message, { color: theme.refus }]}
                  accessibilityRole="alert">
                  {message}
                </ThemedText>
              )}

              <BoutonPrincipal
                libelle={envoi ? t('version.envoiEnCours') : t('version.envoyer')}
                onPressAction={() => void envoyer()}
                desactive={!envoyable}
              />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

export default function EcranDeMaVersion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // D104 1A — la sortie se passe à la PORTE : un visiteur voit la porte, jamais
  // le contenu, donc jamais le bouton qui s'y trouve.
  //
  // `activity` est la destination du détail du deal dont on arrive : *deux
  // écrans d'un même parcours ne renvoient pas à deux endroits.*
  return (
    <IdentityGate destination="activity" onDismiss={() => revenir()}>
      <Contenu dealId={id ?? ''} />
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
  message: { marginTop: Spacing.three },
  // Six lignes visibles : assez pour relire un récit de 50 à 2 000 caractères
  // sans transformer l'écran en page blanche. `textAlignVertical` est sans
  // effet sur iOS et requis sur Android.
  saisie: {
    minHeight: 160,
    borderRadius: 12,
    padding: Spacing.three,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
