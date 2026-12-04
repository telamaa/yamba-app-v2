/**
 * parametres.tsx — LE COMPTE A UNE SEULE PAGE (D149, C1 + C2 + C3)
 * ================================================================
 * Cet écran REMPLACE `profile.tsx` et `settings.tsx`. Il n'en reste rien : deux
 * pages pour un compte, c'est deux endroits où chercher un réglage, et c'est le
 * point C3 du cahier — *supprimer les pages en double*.
 *
 * ── CE QUI EST ICI, ET POURQUOI RIEN D'AUTRE ────────────────────────────────
 *
 * L'architecture validée nommait sept groupes (Argent, Confiance, Préférences,
 * Sécurité, Aide…). **Six d'entre eux n'ont, à ce jour, aucune destination
 * native** : il n'existe dans l'app ni écran de finances, ni compte de
 * versement, ni vérification d'identité, ni parcours « Devenir Voyageur », ni
 * écran de sécurité. Le serveur sait les servir ; le téléphone n'a pas encore
 * les écrans.
 *
 * Les écrire quand même en rangées grisées serait reprendre mot pour mot le
 * défaut que **D125 1B** a retiré de cette page (« un écran qui annonce un lot à
 * venir est une promesse, pas une fonction ») et que **D134 2B** a tranché (« le
 * site en propose neuf, l'app en possède deux ; les sept autres sont nommées
 * dans la décision, pas simulées »). Elles sont donc NOMMÉES dans D149, et
 * chacune arrivera avec son écran.
 *
 * **Ce qui est ici est donc exactement ce qui mène quelque part ou écrit
 * quelque chose** — et deux des quatre réglages n'avaient jusqu'ici AUCUN
 * chemin : `messagingReminderEmails` et `analyticsOptIn` étaient déclarés dans
 * `privacy.api.ts` depuis D147 et **aucun écran ne les envoyait**. Deux
 * préférences que le téléphone savait écrire et n'écrivait jamais.
 *
 * ── LA PORTE D'IDENTITÉ RESTE, ET ELLE DÉPLACE UNE DÉCISION ─────────────────
 * `settings.tsx` déclarait n'avoir **aucune** porte, pour qu'un visiteur sans
 * compte puisse régler le thème (D147 1A). L'intention était juste et **la route
 * n'avait qu'une seule porte : une rangée à l'intérieur de `profile.tsx`, lui
 * gardé.** Un visiteur n'a donc JAMAIS pu atteindre cet écran — la règle était
 * écrite, correcte, et du mauvais côté de la condition (le motif de D104, à
 * l'identique).
 *
 * D149 tranche : cette page est celle du COMPTE, elle est gardée, et un visiteur
 * reçoit `system` — l'apparence de son téléphone, ce qu'il veut dans 100 % des
 * cas où il n'a rien demandé. Le réglage redeviendra accessible sans compte le
 * jour où une porte le sera aussi, pas avant.
 */
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { IdentityGate } from '@/components/identity-gate';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { CarteDeCompte } from '@/components/reglages/carte-de-compte';
import { InterrupteurDeReglage } from '@/components/reglages/interrupteur-de-reglage';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { SelecteurDeReglage } from '@/components/reglages/selecteur-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useChangementDeLangue } from '@/i18n/provider';
import { updateMyPreferences } from '@/lib/api/privacy.api';
import { LANGUES_AFFICHEES, type SupportedLocale } from '@/lib/preference-de-langue';
import { ORDRE_DAFFICHAGE, type ThemePreference } from '@/lib/preference-de-theme';
import { usePreferenceDeTheme } from '@/lib/preference-de-theme-context';
import { useSession } from '@/lib/session-context';
import { revenir } from '@/lib/revenir';
import { DELAIS, afficheLaRangee, rangeeManipulable, type Delai } from '@/lib/verrou-biometrique'; // D154
import { useVerrou } from '@/lib/verrou-context'; // D154

function ContenuDesParametres() {
  const t = useTranslations('tabs');
  /**
   * **Un second espace de noms, et c'est délibéré.** La rangée « Versements »
   * nomme une DESTINATION ; son titre doit être exactement celui de la page qui
   * s'ouvre, sans quoi le membre ne sait pas qu'il est arrivé. Le recopier dans
   * `tabs.json` en ferait deux chaînes à garder en phase — *une source de vérité
   * que l'on n'importe pas est un commentaire* (D110).
   */
  const tv = useTranslations('versements');
  // D177 — la rangée lit le TITRE de la page, elle ne le recopie pas.
  const tb = useTranslations('bilan');
  const ta = useTranslations('aide');
  const { user, signOut } = useSession();
  const { preference, prete: themePret, definir } = usePreferenceDeTheme();
  const { changer: changerLaLangue, prete: languePrete } = useChangementDeLangue();
  const locale = useLocale();

  /**
   * **L'ÉTAT DES DEUX BASCULES EST LOCAL, ET AMORCÉ PAR LA SESSION.**
   * Il est sûr de l'amorcer ici : ce composant n'est monté qu'une fois la
   * session complète (la porte d'identité le remplace sinon), donc `user` ne
   * peut pas être absent au premier rendu — le piège classique d'un `useState`
   * amorcé par une valeur qui arrive plus tard.
   */
  const [rappels, setRappels] = useState(user?.messagingReminderEmails ?? true);
  const [audience, setAudience] = useState(user?.analyticsOptIn ?? false);

  /**
   * **CES DEUX ÉCRITURES NE SONT PAS « AU MIEUX », ET LA BASCULE REVIENT EN
   * ARRIÈRE SI ELLES ÉCHOUENT.** C'est l'inverse du thème, dont l'échec ne
   * change rien à ce que le membre voit (`privacy.api.ts` le dit) : ces deux-ci
   * décident de choses RÉELLES — un e-mail qui part, une mesure qui est prise.
   * Une bascule qui reste en place après un échec affirme un état que le
   * serveur ne connaît pas.
   */
  const basculerLesRappels = useCallback(
    (valeur: boolean) => {
      setRappels(valeur);
      void updateMyPreferences({ messagingReminderEmails: valeur }).catch(() => {
        setRappels(!valeur);
      });
    },
    []
  );

  const basculerLAudience = useCallback((valeur: boolean) => {
    setAudience(valeur);
    void updateMyPreferences({ analyticsOptIn: valeur }).catch(() => {
      setAudience(!valeur);
    });
  }, []);

  /**
   * **LE VERROU D'APPLICATION (D154).** Son état ne vient pas du compte mais de
   * CET appareil : la rangée n'existe donc que si le téléphone a le capteur, et
   * elle n'est manipulable que si quelque chose y est enregistré. *Une rangée
   * qui s'affiche sur un appareil qui ne peut pas la servir est le défaut de
   * D100 ; une rangée masquée parce que rien n'est enregistré est le défaut
   * inverse — le membre croit que Yamba ne sait pas faire.*
   */
  const verrou = useVerrou();
  const verrouVisible = verrou.prete && afficheLaRangee(verrou.appareil.aptitude);
  const verrouManipulable = rangeeManipulable(verrou.appareil.aptitude);

  /**
   * **L'ARMEMENT PASSE PAR UN GESTE, ET L'INTERRUPTEUR NE BOUGE QU'APRÈS.** Le
   * cahier l'exige : un prompt biométrique réussi est requis pour activer. Une
   * bascule optimiste afficherait « activé » après une annulation — *une bascule
   * n'affiche que ce qui est ENREGISTRÉ*, la leçon payée sur le site.
   */
  const basculerLeVerrou = useCallback(
    (valeur: boolean) => {
      if (!valeur) {
        void verrou.desarmer();
        return;
      }
      void verrou.armer(t('verrou.invite')).then((issue) => {
        // `issue === null` : c'est fait, et le contexte a déjà basculé. Sinon on
        // ne touche à rien — l'interrupteur est resté où il était, et c'est
        // exactement ce qu'il faut qu'il montre.
        if (issue === 'indisponible' || issue === 'sansSentinelle') void Linking.openSettings();
      });
    },
    [t, verrou]
  );


  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          {/* D125 1A — la rangée d'en-tête est EN HAUT et à part : le retour de
              D105 vivait dans le conteneur du contenu, et se retrouvait au
              milieu de l'écran. */}
          <View style={styles.entete}>
            <BackButton label={t('parametres.retour')} />
          </View>

          {/* Le grand titre de la page, sous le retour : la grammaire des neuf
              autres écrans poussés de l'app. */}
          <ThemedText type="title" style={styles.titre}>
            {t('parametres.titre')}
          </ThemedText>

          {user !== null ? (
            <CarteDeCompte
              prenom={user.firstName}
              nom={user.lastName}
              email={user.email}
              photo={user.avatar?.url ?? null}
              action={t('parametres.carteAction')}
              /**
               * **D178 lot 2b — L'EN-TÊTE MÈNE AU PROFIL, plus à la fiche
               * publique.** Elle menait à `/user/{slug}` : *une page qui montre
               * ce qu'on est, là où on venait changer ce qu'on est.* Et elle
               * n'était même pas tapable sans slug — donc muette pour un membre
               * qui n'a pas de profil public.
               *
               * L'écran Profil est atteignable dans tous les cas, et c'est LUI
               * qui offre « voir ce que les autres voient » : on regarde sa
               * fiche publique APRÈS avoir modifié, pas au lieu de modifier.
               */
              onPressAction={() => router.push('/profil')}
            />
          ) : null}

          <View style={styles.blocs}>
            {/* **L'ARGENT EN PREMIER** — l'arbitrage de produit de D149 1B,
                appliqué ici : c'est la seule chose de cette page dont dépend le
                fait d'être payé. Le groupe était NOMMÉ dans D149 comme sans
                destination native ; `versements.tsx` est la première des six à
                arriver, et c'est la seule raison pour laquelle cette rangée a le
                droit d'exister (A205 : aucune rangée ne mène nulle part). */}
            <BlocDeReglages titre={t('parametres.argentTitre')} pied={t('parametres.argentAide')}>
              {/* **Rien à droite, et c'est un choix.** Une valeur devrait dire
                  l'état du compte, que cette page ne connaît pas : elle ne fait
                  aucun appel réseau. *Un état périmé à droite d'une rangée est
                  pire qu'une rangée muette* — c'est le défaut de D100 (un
                  contrôle qui affiche une valeur qu'il n'applique pas). L'état
                  se lit sur la page, qui le lit du serveur. */}
              {/* **D179 lot 3a — LE BILAN AVANT LES VERSEMENTS, et c'est un
                  arbitrage.** On regarde « combien vais-je recevoir » bien plus
                  souvent qu'on ne configure son compte : la configuration est un
                  geste qu'on fait UNE fois, le bilan est une question qu'on se
                  pose chaque semaine. */}
              <RangeeDeReglage
                icone="portefeuille"
                libelle={tb('titre')}
                onPressAction={() => router.push('/bilan')}
              />
              <RangeeDeReglage
                icone="carte-bancaire"
                libelle={tv('titre')}
                onPressAction={() => router.push('/versements')}
              />
            </BlocDeReglages>

            <BlocDeReglages
              titre={t('parametres.preferencesTitre')}
              pied={t('parametres.preferencesAide')}>
              <SelecteurDeReglage<ThemePreference>
                icone="apparence"
                libelle={t('reglages.apparenceChamp')}
                valeur={preference}
                prete={themePret}
                onChangeAction={(choix) => void definir(choix)}
                choix={ORDRE_DAFFICHAGE.map((choix) => ({
                  valeur: choix,
                  libelle: t(`reglages.themes.${choix}`),
                }))}
              />
              <SelecteurDeReglage<SupportedLocale>
                icone="langue"
                libelle={t('reglages.langueChamp')}
                valeur={locale as SupportedLocale}
                prete={languePrete}
                onChangeAction={(choix) => void changerLaLangue(choix)}
                /* **UNE LANGUE SE NOMME DANS SA PROPRE LANGUE.** Les libellés ne
                   viennent PAS des dictionnaires : traduits, « English »
                   deviendrait « Anglais » sur un téléphone français, invisible
                   pour qui le cherche justement pour en sortir. */
                choix={LANGUES_AFFICHEES.map((langue) => ({
                  valeur: langue.code,
                  libelle: langue.nom,
                }))}
              />
            </BlocDeReglages>

            {verrouVisible ? (
              <BlocDeReglages
                titre={t('parametres.securiteTitre')}
                pied={verrouManipulable ? t('parametres.securiteAide') : t('parametres.securiteSansBiometrie')}>
                {/* Une rangée dit UNE seule chose à droite : un interrupteur
                    quand le geste est possible, sinon une VALEUR qui renvoie aux
                    réglages du téléphone — parce que c'est là que ça se répare,
                    pas dans Yamba. */}
                {verrouManipulable ? (
                  <RangeeDeReglage
                    icone="cadenas"
                    libelle={t(`verrou.rangee.${verrou.genre}`)}
                    controle={
                      <InterrupteurDeReglage
                        valeur={verrou.actif}
                        onChangeAction={basculerLeVerrou}
                        nomAccessible={t(`verrou.rangee.${verrou.genre}`)}
                      />
                    }
                  />
                ) : (
                  <RangeeDeReglage
                    icone="cadenas"
                    libelle={t('verrou.rangee.aucun')}
                    valeur={t('verrou.ouvrirLesReglages')}
                    onPressAction={() => void Linking.openSettings()}
                  />
                )}

                {/* D156 — les clés d'accès du COMPTE. Elles n'ont rien à voir avec
                    le verrou juste au-dessus (D153 0B : deux mécanismes que le mot
                    « biométrie » recouvre), mais elles répondent à la même question
                    du membre — *qui peut entrer dans mon compte ?* — donc elles
                    vivent dans le même bloc. */}
                <RangeeDeReglage
                  icone="cle"
                  libelle={t('clefs.titre')}
                  valeur={t('clefs.voir')}
                  onPressAction={() => router.push('/securite')}
                />

                {/* Le délai n'a de sens que si le verrou est armé : l'afficher
                    éteint ferait régler quelque chose qui ne s'applique pas. */}
                {verrou.actif && verrouManipulable ? (
                  <SelecteurDeReglage<Delai>
                    icone="horloge"
                    libelle={t('verrou.delaiChamp')}
                    valeur={verrou.delai}
                    prete={verrou.prete}
                    onChangeAction={(choix) => void verrou.changerLeDelai(choix)}
                    choix={DELAIS.map((choix) => ({
                      valeur: choix,
                      libelle: t(`verrou.delais.${choix}`),
                    }))}
                  />
                ) : null}
              </BlocDeReglages>
            ) : null}

            <BlocDeReglages
              titre={t('parametres.donneesTitre')}
              pied={t('parametres.donneesAide')}>
              <RangeeDeReglage
                icone="courriel"
                libelle={t('parametres.rappels')}
                controle={
                  <InterrupteurDeReglage
                    valeur={rappels}
                    onChangeAction={basculerLesRappels}
                    nomAccessible={t('parametres.rappels')}
                  />
                }
              />
              <RangeeDeReglage
                icone="cadenas"
                libelle={t('parametres.audience')}
                controle={
                  <InterrupteurDeReglage
                    valeur={audience}
                    onChangeAction={basculerLAudience}
                    nomAccessible={t('parametres.audience')}
                  />
                }
              />
            </BlocDeReglages>

            {/* **D179 lot 3b — L'AIDE EST LE DERNIER BLOC, avant la sortie.**
                C'est le dernier endroit où l'on cherche de l'aide avant de
                partir. La rangée LIT le titre de sa page (D177), elle ne le
                recopie pas. */}
            <BlocDeReglages titre={ta('titre')}>
              <RangeeDeReglage
                icone="info"
                libelle={ta('titre')}
                onPressAction={() => router.push('/aide')}
              />
            </BlocDeReglages>
          </View>

          {/* La déconnexion est SEULE et centrée : elle ne se range pas parmi
              les destinations, et on ne la frôle pas en visant une rangée. */}
          <Pressable
            onPress={() => void signOut()}
            accessibilityRole="button"
            style={styles.deconnexion}>
            <ThemedText type="linkPrimary">{t('parametres.deconnexion')}</ThemedText>
          </Pressable>

          {/* D143 lot 3 — la suppression du compte, exigée par la règle 5.1.1(v)
              de l'App Store. EN DERNIER et atténuée : une action irréversible ne
              se range pas parmi les destinations. */}
          <Pressable
            onPress={() => router.push('/suppression-de-compte')}
            accessibilityRole="button"
            style={styles.suppression}>
            <ThemedText type="small" style={styles.suppressionLibelle}>
              {t('suppression.entree')}
            </ThemedText>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

export default function EcranDeParametres() {
  // D104 1A — la sortie se passe à la PORTE, pas seulement au contenu : un
  // visiteur voit la porte, jamais le contenu, donc jamais le bouton qui s'y
  // trouve. Paramètres est le seul des cinq écrans gardés à être POUSSÉ (A210) ;
  // les quatre autres gardent la barre d'onglets pour sortir.
  return (
    <IdentityGate destination="parametres" onDismiss={() => revenir()}>
      <ContenuDesParametres />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  contenu: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.six,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  entete: { alignSelf: 'flex-start' },
  titre: { marginTop: Spacing.three, marginBottom: Spacing.four },
  // La carte de compte touche presque le premier bloc : les blocs, eux, portent
  // leur propre écart (`ESPACE_ENTRE_BLOCS`), donc rien ne s'additionne ici.
  blocs: { marginTop: Spacing.four },
  deconnexion: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  suppression: { alignItems: 'center', paddingTop: Spacing.three },
  /** Discret À DESSEIN : l'action est offerte, jamais mise en avant. */
  suppressionLibelle: { opacity: 0.6 },
});
