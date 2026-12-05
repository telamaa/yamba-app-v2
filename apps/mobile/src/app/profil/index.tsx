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
 * Photo, prénom, nom, **date de naissance**, pays, ville, et — pour un Voyageur
 * seulement — **nom affiché** et **bio**. Plus deux interrupteurs : **« Profil
 * public »** et **« Afficher ma ville »**.
 *
 * **Aucun champ KYC n'existe au schéma** (constat de D172 7A, revérifié le
 * 04/12) : c'est Stripe qui détient le nom vérifié, et Yamba ne prétend pas le
 * contraire. Le téléphone vérifié par code et l'e-mail ne sont PAS ici : ils ont
 * leurs propres parcours de vérification, et un champ qui demande une
 * re-vérification n'appartient pas à un formulaire qui s'enregistre d'un bouton.
 *
 * ── D182 — CE QUE CET EN-TÊTE DISAIT, ET QUE L'ÉCRAN NE FAISAIT PAS ─────────
 * La phrase ci-dessus annonçait « date de naissance » depuis le lot 2b, et le
 * type `Formulaire` ne la portait pas. **Un en-tête est une documentation, et une
 * documentation fausse est pire qu'absente : elle dispense de regarder.** C'est
 * le défaut que D178 0A dénonçait — un contrôle qui promet une capacité absente —
 * commis dans le sous-lot qui le dénonçait. Une fiche compare désormais la liste
 * de cet en-tête aux clés réellement envoyées au serveur.
 *
 * Pire encore : `profil.api.ts` DÉCLARAIT `profilePublic` et `showCity`, donc
 * l'app les recevait à chaque lecture et **aucun écran ne les montrait** — alors
 * que l'aide du bloc « Où tu es » dit au membre « seulement si tu l'autorises
 * dans les Réglages ». *Troisième façon pour un champ de mourir entre le serveur
 * et l'écran : servi, typé, et sans porte.*
 *
 * ── DEUX RÉGIMES D'ENREGISTREMENT, ET C'EST UNE DÉCISION ────────────────────
 * Les SAISIES (prénom, nom, date, nom affiché, bio, pays, ville) attendent le
 * bouton. Les deux INTERRUPTEURS s'appliquent **au toucher**, et reviennent à
 * l'état du serveur si l'écriture échoue.
 *
 * *Un interrupteur qui attend un bouton est un interrupteur qui mente sur son
 * état* : il affiche « activé » pendant que le serveur dit le contraire. C'est
 * la convention du système (Réglages iOS, Paramètres Android) et c'est déjà ce
 * que fait `parametres.tsx` pour les rappels et la mesure d'audience. **Un geste
 * s'applique, une saisie se confirme.**
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { InterrupteurDeReglage } from '@/components/reglages/interrupteur-de-reglage';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { SelecteurDeDate } from '@/components/reglages/selecteur-de-date';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, ContenuDePagePoussee, Spacing } from '@/constants/theme';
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
import { AGE_MINIMUM_ANS, bornesDuSelecteur, dateDOuverture } from '@/lib/date-de-naissance';
import { envoiDuLieu, ramasserLeLieu } from '@/lib/profil-brouillon';
import { getInitials } from '@/lib/trip-format';

type Formulaire = {
  prenom: string;
  nom: string;
  /** `YYYY-MM-DD`, ou `''` quand rien n'est déclaré. */
  naissance: string;
  codePays: string;
  pays: string;
  ville: string;
  placeId: string;
  /** Voyageur seulement — le serveur refuse `NO_CARRIER_PAGE` sans page. */
  nomAffiche: string;
  bio: string;
};

/**
 * Recopié de `PROFILE_BIO_MAX` (contrat) : un écran du mobile ne peut pas
 * importer `@packages/api-contracts` (zod hors du bundle Metro, A223). Une fiche
 * le confronte au Zod RÉEL — *une constante recopiée sans fiche est une
 * constante qui divergera* (D102).
 */
const BIO_MAX = 300;

const VIDE: Formulaire = {
  prenom: '',
  nom: '',
  naissance: '',
  codePays: '',
  pays: '',
  ville: '',
  placeId: '',
  nomAffiche: '',
  bio: '',
};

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
      naissance: servi.birthDate !== null ? servi.birthDate.slice(0, 10) : '',
      codePays: servi.countryCode ?? '',
      pays: servi.country ?? '',
      ville: servi.city ?? '',
      placeId: '',
      // `carrier` est `null` pour un compte sans page Voyageur : les deux champs
      // n'ont alors pas d'écran, et leur valeur vide ne part jamais.
      nomAffiche: servi.carrier?.displayName ?? '',
      bio: servi.carrier?.bio ?? '',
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

    /**
     * **`''` VEUT DIRE « EFFACER », et `undefined` « ne touche pas ».** La
     * distinction n'est pas cosmétique : le contrat accepte `birthDate: null`
     * pour retirer la date, et ne RIEN envoyer la laisse intacte. Confondre les
     * deux effacerait la date de naissance de quiconque modifie son prénom.
     * C'est le piège null-vs-absent du dépôt, transposé à un formulaire.
     */
    const naissanceServie = profil.birthDate !== null ? profil.birthDate.slice(0, 10) : '';
    if (forme.naissance !== naissanceServie) {
      corps.birthDate = forme.naissance === '' ? null : forme.naissance;
    }

    /**
     * Les deux champs du Voyageur ne partent QUE s'il a une page : sans elle le
     * serveur répond `NO_CARRIER_PAGE`, et envoyer un champ dont on sait qu'il
     * sera refusé est une requête qu'on s'inflige. L'écran ne les montre pas
     * non plus — *on ne montre pas un champ dont l'envoi sera refusé* (D155).
     */
    if (profil.carrier !== null) {
      if (forme.nomAffiche.trim() !== profil.carrier.displayName) {
        corps.displayName = forme.nomAffiche.trim();
      }
      const bioServie = profil.carrier.bio ?? '';
      if (forme.bio.trim() !== bioServie) {
        corps.bio = forme.bio.trim() === '' ? null : forme.bio.trim();
      }
    }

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
   * **UN INTERRUPTEUR S'APPLIQUE AU TOUCHER, et revient si le serveur refuse.**
   *
   * Pas d'optimisme conservé en cas d'échec : l'état affiché redevient celui du
   * serveur. *Un interrupteur qui reste sur la valeur qu'on a touchée alors que
   * l'écriture a échoué est la pire des deux options* — le membre croit avoir
   * rendu son profil privé, et il est public.
   *
   * On n'écrit pas d'état local en double : `profil` EST l'état affiché, et
   * `adopter` le remplace par la réponse du serveur. Deux sources pour un
   * booléen, c'est deux sources qui divergent (D140).
   */
  const basculer = useCallback(
    async (champ: 'profilePublic' | 'showCity') => {
      if (profil === null || geste) return;
      setGeste(true);
      setMessage(null);
      try {
        adopter(await enregistrerMonProfil({ [champ]: !profil[champ] }));
      } catch (error) {
        setMessage({
          ton: 'erreur',
          texte: error instanceof ApiError ? error.message : t('erreur.enregistrement'),
        });
      } finally {
        setGeste(false);
      }
    },
    [adopter, geste, profil, t]
  );

  /**
   * Retirer la date de naissance. **Un geste NOMMÉ, et seulement quand il y a
   * quelque chose à retirer** — un champ qu'on ne peut que remplir est un champ
   * qu'on ne peut pas corriger. Il ne part qu'au bouton « Enregistrer », comme
   * toute saisie : *il vide le formulaire, il n'écrit pas.*
   */
  const retirerLaNaissance = useCallback(() => {
    setForme((f) => ({ ...f, naissance: '' }));
  }, []);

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

  /**
   * **UN SEUL INSTANT POUR TOUT L'ÉCRAN, et pas un `Date.now()` par rendu.**
   * Les bornes du sélecteur doivent être STABLES entre deux rendus : recalculées
   * à chaque fois, elles changeraient d'identité et feraient remonter le pont
   * natif pour rien (le motif de D173, qui descend une horloge unique aux
   * bulles). Un écran de profil ne vit pas assez longtemps pour qu'un décalage
   * d'une journée compte — et s'il le faisait, le serveur trancherait.
   */
  const [maintenant] = useState(() => new Date());
  const bornes = useMemo(() => bornesDuSelecteur(maintenant), [maintenant]);

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
          <View style={styles.entete}>
            <BackButton label={t('retour')} />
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

              {/* ── La date de naissance ─────────────────────────────────── */}
              <BlocDeReglages titre={t('naissance.titre')} pied={t('naissance.aide', { ans: AGE_MINIMUM_ANS })}>
                {/* Le contrôle est celui du SYSTÈME (D143) : `DatePicker` SwiftUI
                    compact sur iOS, `DatePickerDialog` Material 3 sur Android.
                    Les bornes viennent du serveur — proposer une date qu'il
                    refusera serait un contrôle qui mente (D99 3C). */}
                <SelecteurDeDate
                  icone="calendrier"
                  libelle={t('champs.naissance')}
                  valeur={forme.naissance === '' ? null : forme.naissance}
                  onChangeAction={(iso) => setForme((f) => ({ ...f, naissance: iso }))}
                  bornes={bornes}
                  /* D197 — l'écran dit sur quoi le calendrier s'ouvre. Le
                     composant portait cette règle, qui n'a de sens que pour une
                     NAISSANCE : le plafond des seize ans, le bord autorisé le
                     plus proche de la majorité des membres. Elle revient ici,
                     avec la fonction qui la nomme. */
                  ouverture={dateDOuverture(
                    forme.naissance === '' ? null : forme.naissance,
                    maintenant
                  )}
                  libelleVide={t('champs.aucun')}
                  langue={locale}
                />
                {forme.naissance !== '' ? (
                  <RangeeDeReglage
                    icone="corbeille"
                    libelle={t('naissance.retirer')}
                    onPressAction={retirerLaNaissance}
                  />
                ) : null}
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

              {/* ── Le Voyageur : nom affiché et bio ────────────────────── */}
              {profil?.carrier !== null && profil !== null ? (
                <BlocDeReglages titre={t('voyageur.titre')} pied={t('voyageur.aide')}>
                  <ChampTexte
                    libelle={t('champs.nomAffiche')}
                    valeur={forme.nomAffiche}
                    onChangeAction={(v) => setForme((f) => ({ ...f, nomAffiche: v }))}
                    autoComplete="nickname"
                  />
                  {/* La bio est le seul champ MULTILIGNE de l'écran : son
                      plafond est celui du contrat, et le compteur le dit AVANT
                      la coupe plutôt qu'après (le refus silencieux d'une saisie
                      tronquée est le défaut qu'A209 nomme). */}
                  <ChampTexte
                    libelle={t('champs.bio')}
                    valeur={forme.bio}
                    onChangeAction={(v) => setForme((f) => ({ ...f, bio: v.slice(0, BIO_MAX) }))}
                    multiligne
                    maxLongueur={BIO_MAX}
                    compteur={t('champs.bioCompteur', { n: forme.bio.length, max: BIO_MAX })}
                  />
                </BlocDeReglages>
              ) : null}

              {/* ── Ce qui est visible, et par qui ──────────────────────── */}
              <BlocDeReglages titre={t('visibilite.titre')} pied={t('visibilite.aide')}>
                <RangeeDeReglage
                  icone="oeil"
                  libelle={t('visibilite.profilPublic')}
                  controle={
                    <InterrupteurDeReglage
                      valeur={profil?.profilePublic ?? true}
                      onChangeAction={() => void basculer('profilePublic')}
                      nomAccessible={t('visibilite.profilPublic')}
                    />
                  }
                />
                {/**
                 * **SANS VILLE, CE N'EST PLUS UN INTERRUPTEUR : C'EST UNE
                 * EXPLICATION.** Il gouvernerait le vide, et un contrôle qui
                 * bascule sans rien produire est la famille D100. La rangée
                 * reste VISIBLE et dit quoi faire — *un contrôle fermé que rien
                 * n'explique est un cul-de-sac* (A209).
                 *
                 * Et c'est le garde de `RangeeDeReglage` qui impose la forme :
                 * il refuse qu'une rangée porte une valeur ET un contrôle. *Un
                 * garde bien posé ne se contourne pas, il instruit.*
                 */}
                {forme.ville.trim() !== '' ? (
                  <RangeeDeReglage
                    icone="lieu"
                    libelle={t('visibilite.afficherLaVille')}
                    controle={
                      <InterrupteurDeReglage
                        valeur={profil?.showCity ?? true}
                        onChangeAction={() => void basculer('showCity')}
                        nomAccessible={t('visibilite.afficherLaVille')}
                      />
                    }
                  />
                ) : (
                  <RangeeDeReglage
                    icone="lieu"
                    libelle={t('visibilite.afficherLaVille')}
                    valeur={t('visibilite.villeDabord')}
                  />
                )}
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
  multiligne = false,
  maxLongueur = 40,
  compteur,
}: {
  libelle: string;
  valeur: string;
  onChangeAction: (v: string) => void;
  /**
   * Absent sur la bio : **il n'existe aucune valeur `autoComplete` pour un texte
   * libre**, et en mettre une au hasard ferait proposer au clavier de remplir
   * une biographie avec un nom. *Un indice de remplissage faux est pire
   * qu'aucun.*
   */
  autoComplete?: 'given-name' | 'family-name' | 'nickname';
  multiligne?: boolean;
  maxLongueur?: number;
  /** Le compte de caractères, affiché AVANT la coupe — jamais après. */
  compteur?: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.champ}>
      <View style={styles.champEntete}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.champLibelle}>
          {libelle}
        </ThemedText>
        {compteur !== undefined ? (
          <ThemedText type="small" themeColor="textSecondary">
            {compteur}
          </ThemedText>
        ) : null}
      </View>
      <TextInput
        value={valeur}
        onChangeText={onChangeAction}
        style={[styles.saisie, multiligne && styles.saisieHaute, { color: theme.text }]}
        accessibilityLabel={libelle}
        {...(autoComplete !== undefined ? { autoComplete } : {})}
        /**
         * **`words` sur un nom, `sentences` sur un texte libre.** Mettre des
         * capitales à chaque mot d'une biographie en ferait un titre — et
         * D172 capitalise les NOMS, pas les phrases.
         */
        autoCapitalize={multiligne ? 'sentences' : 'words'}
        multiline={multiligne}
        maxLength={maxLongueur}
        // Sur un champ multiligne, « Entrée » doit faire un retour à la ligne :
        // `done` fermerait le clavier au milieu d'un paragraphe.
        returnKeyType={multiligne ? undefined : 'done'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  /**
   * **D201 — LA GOUTTIÈRE EST SUR LE CONTENEUR, plus sur chaque enfant.**
   *
   * Cet écran la posait enfant par enfant (`entete`, `titre`…) et les
   * `BlocDeReglages` n'en recevaient AUCUNE : leur fond touchait le bord de
   * l'écran pendant que le titre au-dessus était rentré de 24 px. Il
   * réservait aussi `ReserveBasse` — la hauteur de la barre d'onglets, qu'un
   * écran POUSSÉ n'a pas. *Les deux marques du même geste : il a été commencé
   * en copiant un écran d'onglet.*
   */
  contenu: { ...ContenuDePagePoussee },
  entete: { alignSelf: 'flex-start' },
  titre: { paddingTop: Spacing.two },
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
  champEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  champLibelle: {},
  saisie: { fontSize: 16, minHeight: 44 },
  // Trois lignes visibles : assez pour relire une bio courte sans transformer
  // la rangée en page. `textAlignVertical` est sans effet sur iOS, requis sur
  // Android — sans lui le texte se centre verticalement dans la boîte.
  saisieHaute: { minHeight: 88, textAlignVertical: 'top' },
  message: {},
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
