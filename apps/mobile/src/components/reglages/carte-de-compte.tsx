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
 * **Le chevron, lui, est dit au LECTEUR D'ÉCRAN** (`${nom} — ${titre de la page
 * ouverte}`), parce qu'un chevron se VOIT mais ne s'entend pas : ce qui est
 * implicite à l'œil doit être explicite à l'oreille. **Et ce titre se LIT dans la
 * page d'arrivée** (R31, D288) — recopié, il survit à son objet : il a promis la
 * fiche publique pendant tout le temps où la carte ouvrait déjà l'édition.
 *
 * ── LA CARTE N'EST PRESSABLE QUE SI ELLE MÈNE QUELQUE PART ──────────────────
 * Sans geste, la carte se rend en `View` : *une porte sans destination est
 * exactement ce que D125 a retiré de cet écran.* La règle reste, et c'est
 * l'appelant qui décide en passant, ou non, un geste.
 *
 * **CE PARAGRAPHE DÉCRIVAIT UNE CONDITION QUI N'EXISTE PLUS (corrigé par R31,
 * D288).** Il disait : *« le profil public vit à `/user/[slug]` […] sans slug, la
 * carte se rend en `View` »*. D178 lot 2b a changé la destination pour l'écran
 * Profil, **qui existe toujours** — donc la condition n'a plus d'objet, et sa
 * propre fiche l'écrit (`page-de-parametres.spec.ts` : *« une porte
 * conditionnelle devient inconditionnelle quand sa destination cesse de
 * l'être »*). Le commentaire, lui, est resté.
 *
 * *Deux restes du même oubli dans le même fichier* — celui-ci et le nom
 * accessible — et la leçon vaut pour les deux : **un lot qui change une
 * destination relit tout ce qui la nomme**, le code comme la prose.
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
  /**
   * **LE TITRE DE L'ÉCRAN QUE LE CHEVRON OUVRE — lu, jamais recopié (R31, D288).**
   *
   * Elle s'appelait `action: string` et acceptait n'importe quelle phrase. C'est
   * ce qui a permis à *« voir mon profil public »* de survivre à sa destination :
   * D178 lot 2b a fait pointer la carte vers l'écran Profil (l'édition) et a
   * laissé le nom qui promettait la fiche PUBLIQUE. **Invisible à l'œil** — cette
   * chaîne ne s'affiche pas — **et audible au lecteur d'écran.**
   *
   * Le nom dit la règle, parce que *un nom qui n'exige rien se remplit de
   * n'importe quoi* : on y passe le **titre de l'écran de destination**, lu dans
   * son propre espace de noms, comme le font déjà les rangées « Clés d'accès »,
   * « Aide » et « Mes données » de cette page (D177 : *la rangée LIT le titre de
   * sa page, elle ne le recopie pas*).
   *
   * C'est la forme de D105 — le `BackButton` n'expose AUCUNE prop `size` : *on
   * rend l'usage fautif difficile à écrire plutôt que facile à détecter.*
   */
  titreDeLaDestination: string;
  /** Absent = la carte ne mène nulle part, et ne se presse donc pas. */
  onPressAction?: () => void;
};

export function CarteDeCompte({
  prenom,
  nom,
  email,
  photo,
  titreDeLaDestination,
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
        <ThemedText type="subtitle" style={styles.nom} numberOfLines={2}>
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
      accessibilityLabel={`${nomComplet} — ${titreDeLaDestination}`}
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
  /**
   * **R43.5 / D331 — LE NOM SE MESURE CONTRE LE MODÈLE QUE CETTE CARTE CITE.**
   *
   * Retour de l'utilisateur, 15/12 : *« dans Réglage, le nom et prénom sont trop
   * grands »*. Mesuré : au cran `subtitle` (20 pt) au-dessus d'une adresse à
   * 13 pt, le rapport valait **1,54** — là où la carte « Compte Apple » des
   * Réglages d'iOS, que l'en-tête de ce fichier dit suivre *« mot pour mot »*,
   * tient **17 pour 13**, soit **1,3**. *Une affirmation que le rendu dément est
   * pire qu'une absence d'affirmation* — la phrase est de D204, dans ce fichier,
   * et elle se retourne contre lui.
   *
   * **Pourquoi ici et pas dans l'échelle** : `subtitle` sert **62 fois dans 37
   * fichiers**, et personne n'a demandé de changer trente-six autres écrans ; un
   * sixième cran à 17, entre `default` (15) et `subtitle` (20), rapprocherait les
   * niveaux au lieu de les distinguer, ce que l'échelle exige d'eux.
   *
   * **L'interligne n'est pas libre** : le plancher du dépôt est
   * `lineHeight ≥ 1,35 × fontSize` (né de D95, Plus Jakarta Sans rognant accents
   * et jambages en dessous). 17 exige 23 ; on prend **24** (1,41). *Une taille se
   * change avec son interligne, ou elle se change à moitié.*
   *
   * Le `numberOfLines={2}` de D204 **reste** : baisser la police réduit la
   * fréquence du repli, elle ne le rend pas inutile — vingt-neuf caractères ne
   * tiennent toujours pas sur une ligne dans cette colonne. *Répondre à une
   * demande en retirant un filet serait répondre par une régression.*
   */
  nom: { fontSize: 17, lineHeight: 24 },
  pressee: { opacity: 0.6 },
});
