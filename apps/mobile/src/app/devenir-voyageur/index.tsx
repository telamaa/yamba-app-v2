/**
 * devenir-voyageur/index.tsx — l'étape 1, et le téléphone ne POUVAIT pas l'émettre (R21.1, D274)
 * ================================================================================
 * **CE QUI MANQUAIT N'ÉTAIT PAS UN ÉCRAN, C'ÉTAIT UN CONTRAT.** `carrier.api.ts`
 * portait les trois appels Stripe et ni `POST /carrier/onboarding/profile` ni
 * `/complete` : l'étape 1 du parcours était littéralement inatteignable depuis
 * l'app. Et `SessionUser` ne déclarait pas `carrierPage`, que `/auth/me` sert
 * — donc rien ne pouvait dire où en était le membre.
 *
 * *La parité ne se mesure pas écran par écran, elle se mesure par le CONTRAT que
 * chaque front peut exercer* (D101), **dans les deux sens** (D102).
 *
 * ── UN ÉCRAN PAR ÉTAPE, PAS UN ASSISTANT RECOPIÉ ────────────────────────────
 * Le site est UN composant de 548 lignes qui garde son étape dans un `useState`
 * et dessine une frise. Ici le parcours se POUSSE, comme les dix écrans de
 * `/publish-trip/*` et les huit de `/booking/*` : *copier le WIDGET de l'autre
 * front est la mauvaise façon d'obtenir la parité* (D101).
 *
 * Et l'étape atteinte se lit sur le SERVEUR (`carrierPage.onboardingStep`),
 * jamais dans un état d'écran : un membre qui commence sur son téléphone et
 * finit sur le site doit retrouver son avancement.
 *
 * ── LES RÈGLES NE SONT PAS ICI ──────────────────────────────────────────────
 * Elles vivent dans `lib/profil-voyageur.ts`, **pur et dupliqué octet pour
 * octet** avec le site. Cet écran ne décide rien : il demande les fautes et
 * place les messages. *Une règle écrite dans l'écran qui s'en sert ne protège
 * qu'une page* (D93).
 *
 * ── CE QUE L'ADRESSE A DE PARTICULIER ───────────────────────────────────────
 * Elle ne se tape pas : elle se CHOISIT, sur un écran poussé
 * (`devenir-voyageur/adresse`, `CityPicker` genre `adresses` — le sixième écran
 * servi par ce composant). Une adresse tapée n'a pas de ville, et la ville est
 * ce que le serveur rend public. *Un champ libre qui ressemble à une adresse
 * est une adresse qu'on ne pourra pas situer* (D233).
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { ChampDeSaisie } from '@/components/reglages/champ-de-saisie';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session-context';
import { enregistrerLeProfilVoyageur } from '@/lib/api/carrier.api';
import {
  BIO_LONGUEUR_MAXIMALE,
  BIO_LONGUEUR_MINIMALE,
  CHAMP_DE_LA_FAUTE,
  NOM_LONGUEUR_MINIMALE,
  corpsDuProfil,
  fautesDuProfil,
  type AdresseChoisie,
  type BrouillonDeProfil,
  type FauteDeProfil,
} from '@/lib/profil-voyageur';
import { ramasserLAdresse } from '@/lib/voyageur-brouillon';

export default function DevenirVoyageurScreen() {
  const t = useTranslations('voyageur');
  const theme = useTheme();
  const { user, rafraichir } = useSession();

  const [nom, setNom] = useState('');
  const [bio, setBio] = useState('');
  const [adresse, setAdresse] = useState<AdresseChoisie | null>(null);
  const [telephone, setTelephone] = useState('');
  // Les fautes ne s'affichent qu'APRÈS une tentative : rougir un formulaire
  // vide à l'ouverture est une accusation avant toute action (D100).
  const [tente, setTente] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  // Le pré-remplissage vient du compte, et du profil Voyageur s'il existe déjà
  // (reprise). On n'écrase jamais ce que le membre a tapé.
  useFocusEffect(
    useCallback(() => {
      const cp = user?.carrierPage;
      setNom((v) => (v.length > 0 ? v : (cp?.name ?? user?.firstName ?? '')));
      setBio((v) => (v.length > 0 ? v : (cp?.bio ?? '')));
      setTelephone((v) => (v.length > 0 ? v : (cp?.phoneE164 ?? '')));
      setAdresse((v) => v ?? (cp?.primaryAddress ?? null));
      // L'écran de choix a pu déposer une adresse pendant qu'on était ailleurs.
      const choisie = ramasserLAdresse();
      if (choisie !== null) setAdresse((v) => ({ ...(v ?? {}), ...choisie }));
    }, [user])
  );

  const brouillon: BrouillonDeProfil = useMemo(
    () => ({ nom, bio, adresse, telephone }),
    [nom, bio, adresse, telephone]
  );
  const fautes = useMemo(() => fautesDuProfil(brouillon), [brouillon]);

  /** Le message d'une faute, pris au dictionnaire — le module n'en porte aucun. */
  const message = useCallback(
    (faute: FauteDeProfil): string =>
      t(`fautes.${faute}`, {
        minimum: faute === 'nomTropCourt' ? NOM_LONGUEUR_MINIMALE : BIO_LONGUEUR_MINIMALE,
        maximum: BIO_LONGUEUR_MAXIMALE,
      }),
    [t]
  );

  /** La faute d'un champ, et seulement si une tentative a eu lieu. */
  const fauteDe = useCallback(
    (champ: 'nom' | 'bio' | 'adresse' | 'telephone'): string | undefined => {
      if (!tente) return undefined;
      const f = fautes.find((x) => CHAMP_DE_LA_FAUTE[x] === champ);
      return f === undefined ? undefined : message(f);
    },
    [tente, fautes, message]
  );

  const continuer = useCallback(async () => {
    setTente(true);
    setRefus(null);
    if (fautes.length > 0) return;
    setEnvoi(true);
    try {
      // Le CORPS est construit par le module : un écran ne devrait pas
      // connaître la forme de ce qu'il envoie, et les deux fronts le
      // composaient à la main avec dix `?? undefined` chacun.
      await enregistrerLeProfilVoyageur(corpsDuProfil(brouillon));
      // On relit le compte AVANT de pousser : l'étape suivante lit
      // `onboardingStep`, et le serveur vient de le faire avancer.
      await rafraichir();
      router.push('/devenir-voyageur/versement');
    } catch {
      setRefus(t('erreur.enregistrement'));
    } finally {
      setEnvoi(false);
    }
  }, [fautes, brouillon, rafraichir, t]);

  const restant = BIO_LONGUEUR_MAXIMALE - bio.trim().length;
  const villeOuChoisir = adresse?.city ?? undefined;

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView edges={['top']}>
        <EnTeteDePage titre={t('titre')} sousTitre={t('etapes.profil')} retour={t('titre')} repli="/(tabs)/publish" />
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.zone} keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <ThemedText type="subtitle">{t('profil.titre')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('profil.aide')}
          </ThemedText>
        </View>

        <BlocDeReglages pied={t('profil.nomIndice')}>
          <ChampDeSaisie
            libelle={t('profil.nom')}
            valeur={nom}
            onChangeAction={setNom}
            autoComplete="nickname"
            exemple={t('profil.nomExemple')}
            faute={fauteDe('nom')}
          />
        </BlocDeReglages>

        <BlocDeReglages>
          <ChampDeSaisie
            libelle={t('profil.bio')}
            valeur={bio}
            onChangeAction={setBio}
            multiligne
            maxLongueur={BIO_LONGUEUR_MAXIMALE}
            compteur={t('profil.bioIndice', { restant })}
            exemple={t('profil.bioExemple')}
            faute={fauteDe('bio')}
          />
        </BlocDeReglages>

        {/**
         * L'adresse est une RANGÉE qui pousse, jamais un champ libre : une
         * adresse tapée n'a pas de ville, et la ville est ce qui devient public.
         */}
        <BlocDeReglages pied={t('profil.adresseIndice')}>
          <RangeeDeReglage
            icone="lieu"
            libelle={t('profil.adresse')}
            valeur={villeOuChoisir ?? t('profil.adresseChoisir')}
            onPressAction={() => router.push('/devenir-voyageur/adresse')}
            attire={fauteDe('adresse') !== undefined}
          />
        </BlocDeReglages>
        {fauteDe('adresse') !== undefined ? (
          <ThemedText type="small" style={[styles.fauteHorsChamp, { color: theme.refus }]}>
            {fauteDe('adresse')}
          </ThemedText>
        ) : null}

        <BlocDeReglages pied={t('profil.telephoneIndice')}>
          <ChampDeSaisie
            libelle={t('profil.telephone')}
            valeur={telephone}
            onChangeAction={setTelephone}
            autoComplete="tel"
            clavier="phone-pad"
            maxLongueur={20}
            exemple={t('profil.telephoneExemple')}
            faute={fauteDe('telephone')}
          />
        </BlocDeReglages>

        {refus !== null ? (
          <ThemedText type="small" style={[styles.fauteHorsChamp, { color: theme.refus }]}>
            {refus}
          </ThemedText>
        ) : null}

        <BoutonPrincipal
          libelle={envoi ? t('profil.enregistrement') : t('profil.continuer')}
          enCours={envoi}
          onPressAction={() => void continuer()}
          style={styles.action}
        />
        {envoi ? <ActivityIndicator style={styles.attente} /> : null}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center', paddingBottom: ReserveBasse, gap: Spacing.three },
  intro: { paddingHorizontal: Spacing.four, gap: Spacing.one },
  fauteHorsChamp: { paddingHorizontal: Spacing.four },
  action: { marginHorizontal: Spacing.four },
  attente: { marginTop: Spacing.two },
});
