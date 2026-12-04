/**
 * profil/index.tsx — modifier son profil, en natif (D178 lot 2b)
 * ===============================================================
 * **CE QUI MANQUAIT : TOUT.** `/auth/me/profile` existe depuis D67 et aucun
 * client mobile ne l'appelait. L'en-tête des Réglages menait à la fiche PUBLIQUE
 * — *une page qui montre ce qu'on est, là où on venait changer ce qu'on est.*
 *
 * Le profil public reste atteignable depuis cette page, et c'est sa place : on
 * va voir ce que les autres voient APRÈS avoir modifié, pas au lieu de modifier.
 *
 * ── LA GRAMMAIRE DE L'ÉCRAN EST CELLE DES RÉGLAGES ──────────────────────────
 * `BlocDeReglages` + `RangeeDeReglage`, comme `parametres.tsx` et `securite.tsx`
 * — pas un formulaire web transposé. Trois conséquences :
 *   • les champs TEXTE sont des rangées avec leur valeur à droite et un
 *     `TextInput` en place, label VISIBLE à gauche (jamais un indice seul : un
 *     champ dont le nom disparaît à la frappe est un champ qu'on ne relit pas) ;
 *   • le pays et la ville sont des rangées qui POUSSENT un écran de choix
 *     (`profil/lieu.tsx`), le geste natif du dépôt depuis A207 ;
 *   • l'enregistrement est EXPLICITE, en bas, avec sa confirmation.
 *
 * ── CE QUI EST LIBREMENT MODIFIABLE, ET POURQUOI ────────────────────────────
 * Prénom, nom, photo, date de naissance, pays, ville. **Aucun champ KYC n'existe
 * au schéma** (constat de D172 7A, revérifié le 04/12) : c'est Stripe qui détient
 * le nom vérifié, et Yamba ne prétend pas le contraire. Le téléphone vérifié par
 * code et l'e-mail ne sont PAS ici : ils ont leurs propres parcours de
 * vérification, et un champ qui demande une re-vérification n'appartient pas à
 * un formulaire qui s'enregistre d'un bouton.
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useChoixDUneImage } from '@/hooks/use-choix-d-une-image';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import { AVATAR_MAX_MB, uploadAvatar } from '@/lib/api/upload.api';
import {
  enregistrerMonProfil,
  lireMonProfil,
  poserMonAvatar,
  retirerMonAvatar,
  type MiseAJourDuProfil,
  type MonProfil,
} from '@/lib/api/profil.api';
import { countryName } from '@/lib/country-name';
import { envoiDuLieu, ramasserLeLieu } from '@/lib/profil-brouillon';
import { getInitials } from '@/lib/trip-format';

type Formulaire = {
  prenom: string;
  nom: string;
  codePays: string;
  pays: string;
  ville: string;
  placeId: string;
};

const VIDE: Formulaire = { prenom: '', nom: '', codePays: '', pays: '', ville: '', placeId: '' };

export default function ProfilScreen() {
  const t = useTranslations('profil');
  const locale = useLocale();
  const theme = useTheme();

  const [profil, setProfil] = useState<MonProfil | null>(null);
  const [forme, setForme] = useState<Formulaire>(VIDE);
  const [chargement, setChargement] = useState(true);
  const [geste, setGeste] = useState(false);
  const [message, setMessage] = useState<{ ton: 'ok' | 'erreur'; texte: string } | null>(null);

  /** Pose le profil servi dans le formulaire — la seule source du remplissage. */
  const adopter = useCallback((servi: MonProfil) => {
    setProfil(servi);
    setForme({
      prenom: servi.firstName,
      nom: servi.lastName,
      codePays: servi.countryCode ?? '',
      pays: servi.country ?? '',
      ville: servi.city ?? '',
      placeId: '',
    });
  }, []);

  /**
   * **AU FOCUS, et non au seul montage** : l'écran de choix du lieu est poussé
   * PAR-DESSUS celui-ci, donc le retour n'est pas un montage. C'est la leçon de
   * la recette du 03/12 (`favorites.tsx`), et c'est aussi ce qui permet de
   * ramasser le lieu déposé par l'écran de choix.
   */
  useFocusEffect(
    useCallback(() => {
      const depose = ramasserLeLieu();
      if (depose !== null) {
        setForme((f) => ({
          ...f,
          ...(depose.pays !== undefined ? { pays: depose.pays } : {}),
          ...(depose.codePays !== undefined ? { codePays: depose.codePays } : {}),
          ...(depose.ville !== undefined ? { ville: depose.ville } : {}),
          ...(depose.placeId !== undefined ? { placeId: depose.placeId } : {}),
        }));
        return;
      }
      // Pas de dépôt : c'est une vraie arrivée sur l'écran, on relit le serveur.
      setChargement(true);
      lireMonProfil()
        .then(adopter)
        .catch(() => setMessage({ ton: 'erreur', texte: t('erreur.chargement') }))
        .finally(() => setChargement(false));
    }, [adopter, t])
  );

  const enregistrer = useCallback(async () => {
    if (profil === null || geste) return;
    setMessage(null);

    const corps: MiseAJourDuProfil = {};
    if (forme.prenom.trim() !== profil.firstName) corps.firstName = forme.prenom.trim();
    if (forme.nom.trim() !== profil.lastName) corps.lastName = forme.nom.trim();

    const lieu = envoiDuLieu(forme, profil);
    if (lieu === 'incomplet') {
      setMessage({ ton: 'erreur', texte: t('erreur.lieuIncomplet') });
      return;
    }
    if (lieu !== null) Object.assign(corps, lieu);

    if (Object.keys(corps).length === 0) {
      setMessage({ ton: 'ok', texte: t('rienAEnregistrer') });
      return;
    }

    setGeste(true);
    try {
      adopter(await enregistrerMonProfil(corps));
      setMessage({ ton: 'ok', texte: t('enregistre') });
    } catch (error) {
      setMessage({
        ton: 'erreur',
        texte: error instanceof ApiError ? error.message : t('erreur.enregistrement'),
      });
    } finally {
      setGeste(false);
    }
  }, [adopter, forme, geste, profil, t]);

  /**
   * La photo. **Le geste de choix est PARTAGÉ** (`useChoixDUneImage`) : un
   * balayage du dépôt refuse qu'un écran appelle `expo-image-picker`
   * directement, et il a raison — deux copies d'une prise de photo divergent
   * (D110). Cet écran ne fournit que ce qui lui est propre : son téléversement,
   * son recadrage carré, et ses mots.
   *
   * **Le plafond est celui du site** (2 Mo) et il est dit AVANT l'échec : un
   * refus après un téléversement de huit secondes est un refus qu'on ne
   * comprend pas.
   */
  const televerserLAvatar = useCallback(
    async (photo: {
      uri: string;
      fileName: string | null;
      mimeType: string | null;
      sizeBytes: number | null;
    }) => {
      const envoi = await uploadAvatar(photo);
      return envoi.ok
        ? ({ ok: true, valeur: envoi } as const)
        : ({ ok: false, code: envoi.code } as const);
    },
    []
  );

  const choixDePhoto = useChoixDUneImage({
    televerser: televerserLAvatar,
    carre: true,
    onRefus: () => setMessage({ ton: 'erreur', texte: t('photo.permission') }),
  });

  const choisirUnePhoto = useCallback(async () => {
    if (geste) return;
    setGeste(true);
    setMessage(null);
    try {
      const envoi = await choixDePhoto.choisir();
      if (envoi === null) {
        // Annulation, refus de permission ou échec : le hook porte le code,
        // l'écran porte les mots.
        const code = choixDePhoto.erreur;
        if (code !== null) {
          setMessage({
            ton: 'erreur',
            texte:
              code === 'TOO_LARGE'
                ? t('photo.tropGrande', { mo: AVATAR_MAX_MB })
                : code === 'INVALID_TYPE'
                  ? t('photo.mauvaisType')
                  : t('photo.echec'),
          });
        }
        return;
      }
      adopter(await poserMonAvatar(envoi.fileId, envoi.url));
      setMessage({ ton: 'ok', texte: t('photo.posee') });
    } catch {
      setMessage({ ton: 'erreur', texte: t('photo.echec') });
    } finally {
      setGeste(false);
    }
  }, [adopter, choixDePhoto, geste, t]);

  const retirerLaPhoto = useCallback(() => {
    if (geste) return;
    /**
     * **Une confirmation ICI, et c'est cohérent avec D175.** Retirer sa photo
     * est irréversible — le fichier part de chez le prestataire — et aucune
     * fenêtre d'annulation ne peut le défaire. *Un geste réversible s'annule, un
     * geste irréversible se confirme.*
     */
    Alert.alert(t('photo.retirerTitre'), undefined, [
      { text: t('annuler'), style: 'cancel' },
      {
        text: t('photo.retirer'),
        style: 'destructive',
        onPress: () => {
          setGeste(true);
          retirerMonAvatar()
            .then((servi) => {
              adopter(servi);
              setMessage({ ton: 'ok', texte: t('photo.retiree') });
            })
            .catch(() => setMessage({ ton: 'erreur', texte: t('photo.echec') }))
            .finally(() => setGeste(false));
        },
      },
    ]);
  }, [adopter, geste, t]);

  const paysLisible = countryName(forme.codePays, locale) ?? forme.pays;

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
          <View style={styles.entete}>
            <BackButton onPress={() => router.back()} label={t('retour')} />
          </View>

          <ThemedText type="title" style={styles.titre}>
            {t('titre')}
          </ThemedText>

          {chargement && profil === null ? (
            <ActivityIndicator color={Brand.mango} style={styles.attente} />
          ) : (
            <View style={styles.blocs}>
              {/* ── La photo ─────────────────────────────────────────────── */}
              <BlocDeReglages titre={t('photo.titre')} pied={t('photo.aide', { mo: AVATAR_MAX_MB })}>
                <View style={styles.photoRangee}>
                  <View style={[styles.pastille, { backgroundColor: theme.backgroundSelected }]}>
                    <ThemedText type="smallBold">
                      {getInitials(forme.prenom, forme.nom.slice(0, 1))}
                    </ThemedText>
                  </View>
                  <View style={styles.photoActions}>
                    <Pressable
                      onPress={() => void choisirUnePhoto()}
                      disabled={geste}
                      accessibilityRole="button"
                      accessibilityLabel={profil?.avatarUrl ? t('photo.changer') : t('photo.ajouter')}
                      style={[styles.bouton, { borderColor: theme.backgroundSelected }]}>
                      <Ionicons name="image-outline" size={15} color={theme.textSecondary} />
                      <ThemedText type="small">
                        {profil?.avatarUrl ? t('photo.changer') : t('photo.ajouter')}
                      </ThemedText>
                    </Pressable>
                    {profil?.avatarUrl ? (
                      <Pressable
                        onPress={retirerLaPhoto}
                        disabled={geste}
                        accessibilityRole="button"
                        accessibilityLabel={t('photo.retirer')}
                        style={[styles.bouton, { borderColor: theme.backgroundSelected }]}>
                        <Ionicons name="trash-outline" size={15} color={theme.textSecondary} />
                        <ThemedText type="small">{t('photo.retirer')}</ThemedText>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </BlocDeReglages>

              {/* ── Le nom ───────────────────────────────────────────────── */}
              <BlocDeReglages titre={t('identite.titre')} pied={t('identite.aide')}>
                <ChampTexte
                  libelle={t('champs.prenom')}
                  valeur={forme.prenom}
                  onChangeAction={(v) => setForme((f) => ({ ...f, prenom: v }))}
                  autoComplete="given-name"
                />
                <ChampTexte
                  libelle={t('champs.nom')}
                  valeur={forme.nom}
                  onChangeAction={(v) => setForme((f) => ({ ...f, nom: v }))}
                  autoComplete="family-name"
                />
              </BlocDeReglages>

              {/* ── Le lieu ──────────────────────────────────────────────── */}
              <BlocDeReglages titre={t('lieu.titre')} pied={t('lieu.aide')}>
                <RangeeDeReglage
                  icone="langue"
                  libelle={t('champs.pays')}
                  valeur={paysLisible || t('champs.aucun')}
                  onPressAction={() =>
                    router.push({
                      pathname: '/profil/lieu',
                      params: { champ: 'pays', valeur: forme.pays },
                    })
                  }
                />
                {/* **La ville ne s'ouvre qu'avec un pays**, et elle le DIT au lieu
                    d'être inerte : un contrôle fermé que rien n'explique est un
                    cul-de-sac (A209). */}
                <RangeeDeReglage
                  icone="lieu"
                  libelle={t('champs.ville')}
                  valeur={
                    forme.codePays.length === 2
                      ? forme.ville || t('champs.aucun')
                      : t('champs.paysDabord')
                  }
                  onPressAction={
                    forme.codePays.length === 2
                      ? () =>
                          router.push({
                            pathname: '/profil/lieu',
                            params: { champ: 'ville', pays: forme.codePays, valeur: forme.ville },
                          })
                      : undefined
                  }
                />
              </BlocDeReglages>

              {/* ── Ce que les autres voient ─────────────────────────────── */}
              {profil?.publicSlug ? (
                <BlocDeReglages titre={t('public.titre')} pied={t('public.aide')}>
                  <RangeeDeReglage
                    icone="oeil"
                    libelle={t('public.voir')}
                    onPressAction={() => router.push(`/user/${profil.publicSlug}`)}
                  />
                </BlocDeReglages>
              ) : null}

              {message !== null ? (
                /**
                 * **LE MESSAGE NE SE DISTINGUE PAS PAR SA COULEUR, et ce n'est
                 * pas un pis-aller.** Le thème du mobile n'a aucune couleur de
                 * danger (`Colors.light` : `text`, `background`,
                 * `backgroundElement`, `backgroundSelected`, `textSecondary`,
                 * `tint`), et en inventer une ici en ferait la septième, hors
                 * du design system — exactement ce que la règle « pas de
                 * couleurs en dur » interdit.
                 *
                 * Surtout, un message d'erreur qui ne se lit qu'à sa couleur est
                 * déjà un défaut d'accessibilité : ce sont les MOTS qui portent
                 * le sens, et `accessibilityLiveRegion` qui le fait entendre.
                 */
                <ThemedText
                  type={message.ton === 'ok' ? 'small' : 'smallBold'}
                  themeColor={message.ton === 'ok' ? 'textSecondary' : 'text'}
                  accessibilityLiveRegion="polite"
                  style={styles.message}>
                  {message.texte}
                </ThemedText>
              ) : null}

              <Pressable
                onPress={() => void enregistrer()}
                disabled={geste}
                accessibilityRole="button"
                accessibilityState={{ busy: geste, disabled: geste }}
                accessibilityLabel={t('enregistrer')}
                style={[styles.enregistrer, { backgroundColor: Brand.mango, opacity: geste ? 0.6 : 1 }]}>
                <ThemedText type="smallBold" style={styles.enregistrerTexte}>
                  {t('enregistrer')}
                </ThemedText>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

/**
 * Un champ texte dans la grammaire des réglages : **le libellé reste visible à
 * gauche** pendant la frappe. Un indice (`placeholder`) disparaît au premier
 * caractère, et le membre qui relit son formulaire ne sait plus ce qu'il a tapé.
 */
function ChampTexte({
  libelle,
  valeur,
  onChangeAction,
  autoComplete,
}: {
  libelle: string;
  valeur: string;
  onChangeAction: (v: string) => void;
  autoComplete: 'given-name' | 'family-name';
}) {
  const theme = useTheme();
  return (
    <View style={styles.champ}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.champLibelle}>
        {libelle}
      </ThemedText>
      <TextInput
        value={valeur}
        onChangeText={onChangeAction}
        style={[styles.saisie, { color: theme.text }]}
        accessibilityLabel={libelle}
        autoComplete={autoComplete}
        autoCapitalize="words"
        maxLength={40}
        returnKeyType="done"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  contenu: { paddingBottom: ReserveBasse, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  entete: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },
  titre: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },
  attente: { marginTop: Spacing.six },
  blocs: { gap: Spacing.four, paddingTop: Spacing.four },
  photoRangee: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three },
  pastille: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  photoActions: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  bouton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    // 44 pt de cible, comme partout dans l'app (Apple HIG, D105/D101).
    minHeight: 44,
  },
  champ: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, gap: Spacing.one },
  champLibelle: {},
  saisie: { fontSize: 16, minHeight: 44 },
  message: { paddingHorizontal: Spacing.four },
  enregistrer: {
    marginHorizontal: Spacing.four,
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // L'encre de la marque, pas celle du thème : la mangue est claire dans les
  // deux apparences (voir `Brand.encreSurMangue`).
  enregistrerTexte: { color: Brand.encreSurMangue },
});
