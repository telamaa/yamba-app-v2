/**
 * carte-de-compte.tsx — la carte d'identité, en tête des Paramètres (D149)
 * ========================================================================
 * Photo (ou initiales), nom, adresse, chevron. C'est la première chose de la
 * page, et elle répond à la question qu'on se pose en l'ouvrant : *de quel
 * compte parle cet écran ?*
 *
 * ── POURQUOI L'ADRESSE, ET NON « VOIR MON PROFIL PUBLIC » ───────────────────
 * Une carte de compte dit DANS QUEL compte on se trouve. L'adresse est la seule
 * chose qui le tranche quand on en possède deux — un nom ne suffit pas, et
 * « Voir mon profil public » décrit la destination plutôt que le compte. C'est
 * la carte « Compte Apple » des Réglages d'iOS, mot pour mot : nom, adresse,
 * chevron, et rien qui annonce où mène le chevron.
 *
 * **Le chevron, lui, est dit au LECTEUR D'ÉCRAN** (`${nom} — ${action}`), parce
 * qu'un chevron se VOIT mais ne s'entend pas : ce qui est implicite à l'œil doit
 * être explicite à l'oreille.
 *
 * ── LA CARTE N'EST PRESSABLE QUE SI ELLE MÈNE QUELQUE PART ──────────────────
 * Le profil public vit à `/user/[slug]`, et le `publicSlug` vient de
 * `/auth/me`. Sans slug, la carte se rend en `View` : *une porte sans
 * destination est exactement ce que D125 a retiré de cet écran.* Et c'est
 * `RangeeDeReglage` qui tient déjà cette règle — ici on ne fait que lui passer,
 * ou non, un geste.
 */
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { COTE_DE_LA_PHOTO, RAYON_DE_BLOC } from '@/lib/gabarit-de-reglages';
import { getInitials } from '@/lib/trip-format';

export type ProprietesDeCarteDeCompte = {
  /**
   * Prenom et nom SEPARES, et non une chaine deja assemblee : `getInitials`
   * prend les deux (D88 — il avait recu un nom complet la ou il attendait une
   * initiale, et « Marven MABIALA » donnait « MMABIALA » dans la pastille).
   * Les recoller ici et les redecouper la serait exactement ce defaut.
   */
  prenom: string;
  nom: string;
  email: string;
  photo: string | null;
  /** Le nom lu par le lecteur d'écran pour dire OÙ mène le chevron. */
  action: string;
  /** Absent = la carte ne mène nulle part, et ne se presse donc pas. */
  onPressAction?: () => void;
};

export function CarteDeCompte({
  prenom,
  nom,
  email,
  photo,
  action,
  onPressAction,
}: ProprietesDeCarteDeCompte) {
  const theme = useTheme();
  const nomComplet = `${prenom} ${nom}`.trim();

  const contenu = (
    <>
      <View style={[styles.pastille, { backgroundColor: theme.backgroundSelected }]}>
        {photo !== null ? (
          <Image
            source={{ uri: photo }}
            style={styles.photo}
            contentFit="cover"
            // Un visage qui apparaît d'un coup sur une pastille ronde « saute ».
            transition={120}
          />
        ) : (
          <ThemedText type="subtitle">{getInitials(prenom, nom)}</ThemedText>
        )}
      </View>
      <View style={styles.textes}>
        {/**
          * **D204 — LE NOM TIENT SUR DEUX LIGNES, et c'est le modèle cité.**
          *
          * Ce commentaire disait « le nom ne cède pas la place : c'est
          * l'identité » — et le nom cédait quand même : au cran `subtitle`,
          * vingt-neuf caractères ne tiennent pas sur une ligne, et la capture
          * du 05/12 montrait « Cirnat Princesse G… ». *Une affirmation que le
          * rendu dément est pire qu'une absence d'affirmation.*
          *
          * La carte du compte Apple des Réglages d'iOS — celle que l'en-tête
          * de ce fichier dit suivre « mot pour mot » — met le nom sur DEUX
          * lignes. On la suit jusqu'au bout. L'adresse, elle, reste sur une :
          * c'est elle qui cède.
          */}
        <ThemedText type="subtitle" numberOfLines={2}>
          {nomComplet}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {email}
        </ThemedText>
      </View>
      {onPressAction ? (
        <Icone nom="chevron-avant" taille="petite" couleur={theme.textSecondary} />
      ) : null}
    </>
  );

  if (!onPressAction) {
    return (
      <View style={[styles.carte, { backgroundColor: theme.backgroundElement }]}>{contenu}</View>
    );
  }

  return (
    <Pressable
      onPress={onPressAction}
      accessibilityRole="button"
      accessibilityLabel={`${nomComplet} — ${action}`}
      style={({ pressed }) => [
        styles.carte,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressee,
      ]}>
      {contenu}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: RAYON_DE_BLOC,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  pastille: {
    width: COTE_DE_LA_PHOTO,
    height: COTE_DE_LA_PHOTO,
    borderRadius: COTE_DE_LA_PHOTO / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: { width: '100%', height: '100%' },
  textes: { flex: 1, gap: 2 },
  pressee: { opacity: 0.6 },
});
