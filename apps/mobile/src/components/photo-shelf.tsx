/**
 * photo-shelf.tsx — L'ÉTAGÈRE À PHOTOS, une fois pour toutes (D115).
 * ====================================================================
 * La prise de photo était recopiée dans TROIS écrans (`booking/content.tsx`,
 * `shipment/[id]/report.tsx`, `publish-trip/review.tsx`) : vignettes, voile
 * de téléversement, croix de retrait, ligne d'échec, chacun pour soi. La
 * prise en charge en aurait fait une quatrième et la remise une cinquième.
 * **On factorise au moment où l'on devient le quatrième, pas le deuxième.**
 *
 * Les trois copies existantes ne sont PAS migrées : entrer dans le tunnel de
 * réservation pour un motif cosmétique est un risque, pas une dette qu'on
 * paie. Une fiche les COMPTE — une dette comptée se rembourse, une dette
 * promise s'oublie.
 *
 * ── CE QU'IL AJOUTE AUX TROIS COPIES ────────────────────────────────────
 * Un RÉESSAI par photo. Les trois copies ne savent que RETIRER une photo en
 * échec : le Voyageur devait reprendre la photo du colis ouvert, debout,
 * devant l'Expéditeur. Le fichier est déjà sur l'appareil — on le renvoie.
 *
 * ── UN SEUL BOUTON DEPUIS D258, ET L'ARGUMENT CONTRAIRE EST NOMMÉ ───────
 * Ce fichier a longtemps défendu l'inverse : *« les deux boutons sont
 * VISIBLES […] deux boutons = un geste ; une alerte = deux gestes et une
 * liste à lire. »* L'argument tenait debout — **à condition que les deux
 * boutons tiennent sur une rangée.**
 *
 * Ils n'y tenaient pas. `boutons` portait `flexWrap: 'wrap'`, et mesuré sur
 * la capture du 10/12 « Prendre une photo » et « Depuis la photothèque »
 * occupent **96 pt sur deux lignes**, soit la moitié de la section photo pour
 * un choix fait une fois. Le budget de `lib/hauteur-de-la-remise.ts` comptait
 * UNE action, en appelant cela « la rangée de boutons » : il sous-estimait de
 * 48 pt sur les TROIS écrans qui montent cette étagère.
 *
 * > **Un argument d'ergonomie qui repose sur une géométrie se vérifie sur la
 * > géométrie** — celui-là a tenu trois semaines sans qu'on regarde l'écran.
 *
 * Reste un seul bouton, pleine largeur, qui ouvre `ChoixDeSourcePhoto` — une
 * feuille du SYSTÈME, pas l'`Alert` centrée des trois copies. L'appareil
 * photo y est toujours la PREMIÈRE rangée : on est devant le colis.
 *
 * ── IL NE CONNAÎT AUCUN DICTIONNAIRE ────────────────────────────────────
 * Ses mots arrivent en `textes`. Le signalement dit « preuves », la prise en
 * charge dit « le colis ouvert » : un composant partagé qui choisirait les
 * mots imposerait le vocabulaire du PREMIER appelant (leçon D104 — « quand
 * un composant devient partagé, ses commentaires décrivent le premier
 * appelant »).
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ChoixDeSourcePhoto } from '@/components/choix-de-source-photo';
import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { placesLibres, type PhotoLocale } from '@/lib/photos';
import type { SourcePhoto } from '@/hooks/use-photos';

export type TextesDeLEtagere = {
  /** D258 — le libellé du BOUTON unique : « Ajouter une photo ». */
  ajouter: string;
  /** « Prendre une photo » — l'appareil photo, première rangée de la feuille. */
  prendre: string;
  /** « Depuis la photothèque » */
  photothèque: string;
  /** « Annuler » — la sortie explicite de la feuille. */
  annuler: string;
  retirer: string;
  reessayer: string;
  /** Le code d'échec, déjà traduit par l'appelant (`INVALID_TYPE`…). */
  echec: (code: string) => string;
};

export function PhotoShelf({
  photos,
  max,
  textes,
  onChoisirAction,
  onRetirerAction,
  onReessayerAction,
}: {
  photos: readonly PhotoLocale[];
  max: number;
  textes: TextesDeLEtagere;
  onChoisirAction: (source: SourcePhoto) => void;
  onRetirerAction: (id: string) => void;
  onReessayerAction: (id: string) => void;
}) {
  const theme = useTheme();
  const libres = placesLibres(photos, max);
  const [choixOuvert, setChoixOuvert] = useState(false);

  return (
    <View style={styles.bloc}>
      {photos.length > 0 ? (
        <View style={styles.rangee}>
          {photos.map((photo) => (
            <View key={photo.id} style={styles.boite}>
              <Image source={{ uri: photo.uri }} style={styles.image} contentFit="cover" />

              {photo.uploading ? (
                <View style={styles.voile}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : null}

              {/* Une photo en échec se RÉESSAIE : tout le carré est la cible,
                  parce qu'un carré de 84 pt vaut mieux qu'une icône de 20. */}
              {photo.errorCode !== null ? (
                <Pressable
                  onPress={() => onReessayerAction(photo.id)}
                  accessibilityRole="button"
                  accessibilityLabel={textes.reessayer}
                  style={[styles.voile, styles.voileEchec]}>
                  <Ionicons name="refresh" size={20} color="#FFFFFF" />
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => onRetirerAction(photo.id)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={textes.retirer}
                style={styles.croix}>
                <Ionicons name="close" size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {/* Le code d'échec est traduit par l'APPELANT : ImageKit répondrait en
          anglais, et son message n'est pas pour le membre. */}
      {photos
        .filter((photo) => photo.errorCode !== null)
        .map((photo) => (
          <ThemedText key={`${photo.id}-echec`} type="small" style={{ color: theme.refus }}>
            {textes.echec(photo.errorCode as string)}
          </ThemedText>
        ))}

      {/* **UN SEUL BOUTON, PLEINE LARGEUR (D258).** Il ne dit plus QUELLE
          source : il dit l'INTENTION. Le choix de la source arrive après,
          dans la feuille — et il n'est plus payé par qui ne photographie
          pas. */}
      {libres > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={textes.ajouter}
          onPress={() => setChoixOuvert(true)}
          style={({ pressed }) => [
            styles.bouton,
            { borderColor: theme.backgroundSelected },
            pressed && styles.presse,
          ]}>
          <Icone nom="appareil-photo" taille="moyenne" couleur={theme.text} />
          <ThemedText type="smallBold">{textes.ajouter}</ThemedText>
        </Pressable>
      ) : null}

      <ChoixDeSourcePhoto
        ouvert={choixOuvert}
        textes={{
          titre: textes.ajouter,
          prendre: textes.prendre,
          photothèque: textes.photothèque,
          annuler: textes.annuler,
        }}
        onChoisirAction={onChoisirAction}
        onFermerAction={() => setChoixOuvert(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: { gap: Spacing.two },
  rangee: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  boite: { width: 84, height: 84, borderRadius: 12, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  voile: {
    // Les quatre côtés à la main : `StyleSheet.absoluteFillObject` n'existe
    // plus dans les typages de React Native 0.86.
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  voileEchec: { backgroundColor: 'rgba(220,38,38,0.55)' },
  croix: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  bouton: {
    flexDirection: 'row',
    // **D258 — CENTRÉ ET PLEINE LARGEUR, DONC PAS DE `flexWrap`.** La rangée
    // de deux boutons portait `flexWrap: 'wrap'` et c'est elle qui faisait
    // mentir le budget : un seul bouton ne peut plus passer à la ligne.
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: 12,
    // 44 pt : la cible minimale d'un geste sur un téléphone.
    minHeight: 44,
    paddingHorizontal: Spacing.three,
  },
  presse: { opacity: 0.7 },
});
