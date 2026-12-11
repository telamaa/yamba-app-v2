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
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { IdentityGate } from '@/components/identity-gate';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { CarteDeCompte } from '@/components/reglages/carte-de-compte';
import { InterrupteurDeReglage } from '@/components/reglages/interrupteur-de-reglage';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { gesteDuParcoursVoyageur } from '@/lib/profil-voyageur';
import { SelecteurDeReglage } from '@/components/reglages/selecteur-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { useChangementDeLangue } from '@/i18n/provider';
import { chargerLesVibrations, reglerLesVibrations } from '@/lib/haptique';
import { updateMyPreferences } from '@/lib/api/privacy.api';
import { LANGUES_AFFICHEES, type SupportedLocale } from '@/lib/preference-de-langue';
import { ORDRE_DAFFICHAGE, type ThemePreference } from '@/lib/preference-de-theme';
import { VIBRATIONS_PAR_DEFAUT } from '@/lib/vibrations';
import { usePreferenceDeTheme } from '@/lib/preference-de-theme-context';
import { useSession } from '@/lib/session-context';
import { revenir } from '@/lib/revenir';
import { DELAIS, afficheLaRangee, rangeeManipulable, type Delai } from '@/lib/verrou-biometrique'; // D154
import { useVerrou } from '@/lib/verrou-context'; // D154

function ContenuDesParametres() {
  const t = useTranslations('tabs');
  /**
   * **D199 — les deux espaces de noms de l'argent sont partis AVEC le bloc.**
   * `versements` et `bilan` ne servaient qu'aux deux rangées déplacées ; les
   * garder ici laisserait deux lectures que plus rien n'affiche. *Un lot qui
   * déplace une rangée déplace aussi ce qui la nourrit* — sinon la page
   * suivante hérite d'un import qu'elle ne comprend plus.
   */
  const ta = useTranslations('aide');
  /** D245 — la rangée LIT le titre de sa page, elle ne le recopie pas (D177). */
  const tb = useTranslations('blocage');
  /** D279 — même règle : « Mes données » se nomme dans son propre espace. */
  const td = useTranslations('donnees');
  /**
   * R31 (D288) — **la CARTE DE COMPTE lit elle aussi le titre de sa page**, et
   * c'était la seule porte de cet écran à ne pas le faire : elle annonçait
   * « voir mon profil public » au lecteur d'écran alors qu'elle ouvre l'écran
   * d'édition depuis D178 lot 2b. *Un libellé de destination recopié survit à
   * sa destination* — celui-ci l'a fait, invisible à l'œil, pendant tout ce
   * temps.
   */
  const tprofil = useTranslations('profil');
  const { user, signOut } = useSession();
  const tv = useTranslations('voyageur');
  const gesteVoyageur = gesteDuParcoursVoyageur(user);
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
   * **LES VIBRATIONS SONT UN RÉGLAGE DE CET APPAREIL (D217).** Comme le verrou
   * plus bas, et contrairement aux deux bascules du bloc « Données » : une
   * vibration est une sensation physique liée au téléphone, elle ne veut rien
   * dire sur un autre appareil. Rien ne part au serveur.
   *
   * `null` signifie « le trousseau n'a pas encore répondu », pas « non » : la
   * rangée affiche donc le DÉFAUT en attendant, jamais un interrupteur éteint
   * qui mentirait sur ce que l'app va faire (D162 0B).
   */
  const [vibrations, setVibrations] = useState<boolean | null>(null);

  useEffect(() => {
    let vivant = true;
    void chargerLesVibrations().then((actives) => {
      if (vivant) setVibrations(actives);
    });
    return () => {
      vivant = false;
    };
  }, []);

  /**
   * **UNE BASCULE N'AFFICHE QUE CE QUI EST ENREGISTRÉ.** `reglerLesVibrations`
   * rend `false` quand le trousseau refuse l'écriture : l'interrupteur revient
   * alors en arrière, parce qu'un « éteint » affiché sur un réglage non
   * mémorisé ferait vibrer l'app au prochain démarrage sans rien expliquer.
   */
  const basculerLesVibrations = useCallback((valeur: boolean) => {
    setVibrations(valeur);
    void reglerLesVibrations(valeur).then((tenu) => {
      if (!tenu) setVibrations(!valeur);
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
          {/* **D207 — LE TITRE EST REMONTÉ SUR LA LIGNE DU RETOUR.** Le
              commentaire d'avant invoquait « la grammaire des neuf autres
              écrans poussés » : compté, ils étaient DOUZE d'un côté et TREIZE
              de l'autre. Le grand titre sous le retour imitait le *large
              title* d'iOS, qui se replie au défilement — celui-ci ne se
              repliait jamais, donc il coûtait une ligne sans rien acheter. */}
          <EnTeteDePage retour={t('parametres.retour')} titre={t('parametres.titre')} />

          {user !== null ? (
            <CarteDeCompte
              prenom={user.firstName}
              nom={user.lastName}
              email={user.email}
              photo={user.avatar?.url ?? null}
              titreDeLaDestination={tprofil('titre')}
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
            {/* **D199 — L'ARGENT A QUITTÉ CETTE PAGE, et c'est un renversement
                assumé de D149 1B.** Le bloc « Finances » (Bilan, Versements)
                ouvrait cet écran, parce que c'était « la seule chose de cette
                page dont dépend le fait d'être payé ». L'importance était
                juste, la MAISON ne l'était pas : *« Réglages » est l'endroit
                où l'on CONFIGURE, « Suivi » celui où l'on regarde ce qui se
                passe* — et « combien vais-je recevoir » est une question
                hebdomadaire, pas un réglage qu'on pose une fois.

                Il vit désormais sous « Activité », dans l'onglet Suivi
                (`(tabs)/activity.tsx`), avec ses deux libellés. *Mettre en
                premier une chose dans la mauvaise page ne la rend pas plus
                trouvable.* */}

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
              <RangeeDeReglage
                icone="vibration"
                libelle={t('reglages.vibrationsChamp')}
                controle={
                  <InterrupteurDeReglage
                    valeur={vibrations ?? VIBRATIONS_PAR_DEFAUT}
                    onChangeAction={basculerLesVibrations}
                    nomAccessible={t('reglages.vibrationsChamp')}
                  />
                }
              />
            </BlocDeReglages>

            {/**
              * D274 — **LA SECONDE PORTE DU PARCOURS « DEVENIR VOYAGEUR ».**
              * L'en-tête de cet écran nommait six groupes sans destination
              * native, dont celui-ci. Il en reste deux ; celle-là arrive avec
              * son écran, comme D149 l'avait promis — *une rangée grisée qui
              * annonce un lot à venir est une promesse, pas une fonction*
              * (D125 1B).
              *
              * Elle ne s'affiche QUE si le parcours n'est pas terminé : une
              * porte vers un parcours déjà fait est une porte vers rien. Les
              * Voyageurs atteignent leurs versements depuis Activité.
              *
              * **D275 — elle est désormais la SEULE porte volontaire du
              * parcours.** Le seuil de publication a perdu la sienne : on
              * publie librement, et le parcours devient obligatoire à
              * l'acceptation du premier deal (gate D31). Celle-ci reste, parce
              * qu'un membre doit pouvoir s'y préparer AVANT d'avoir un deal à
              * refuser — *une obligation sans anticipation possible est une
              * mauvaise surprise.*
              */}
            {gesteVoyageur !== 'termine' ? (
              <BlocDeReglages titre={tv('seuil.reglagesTitre')} pied={tv('seuil.reglagesAide')}>
                <RangeeDeReglage
                  icone="portefeuille"
                  libelle={tv('seuil.reglagesRangee')}
                  valeur={gesteVoyageur === 'reprendre' ? tv('seuil.reprendre') : undefined}
                  onPressAction={() => router.push('/devenir-voyageur')}
                  attire={gesteVoyageur === 'reprendre'}
                />
              </BlocDeReglages>
            ) : null}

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
              {/* **D245 — la liste des membres bloqués se RELIT.**

                  Elle est dans le bloc « Mes données » et pas dans un bloc à
                  elle : un blocage est une donnée personnelle qu'on a posée,
                  au même titre que l'audience de son profil. Et la rangée ne
                  porte PAS de compteur : le serveur seul connaît la liste, et
                  afficher « 0 » avant de l'avoir lue serait affirmer qu'elle
                  est vide — *un contrôle qui affiche une valeur qu'il n'a pas
                  lue est pire qu'un contrôle sans valeur* (D99 3C). */}
              <RangeeDeReglage
                icone="bloquer"
                libelle={tb('reglages.rangee')}
                onPressAction={() => router.push('/membres-bloques')}
              />
              {/* **R24.5 / D279 — EMPORTER SES DONNÉES, à côté des données
                  qu'on a posées.** Des deux droits RGPD, l'app n'offrait que
                  l'irréversible : la suppression est en pied de cette page
                  depuis toujours, l'export n'existait pas. *Offrir la
                  suppression sans l'export, c'est n'offrir que celui des deux
                  droits qu'on ne peut pas reprendre.*

                  La porte est ICI et pas en pied, **au-dessus** du bouton de
                  suppression : on propose de partir avec ses données avant de
                  proposer de les détruire. Et la rangée LIT le titre de sa page
                  (D177), elle ne le recopie pas. */}
              <RangeeDeReglage
                icone="document"
                libelle={td('rangee')}
                valeur={td('rangeeValeur')}
                onPressAction={() => router.push('/mes-donnees')}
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
  // D201 — le gabarit d'un écran poussé n'a qu'un domicile (`lib/gabarit-de-page.ts`).
  contenu: { ...ContenuDePagePoussee },
  // La carte de compte touche presque le premier bloc : les blocs, eux, portent
  // leur propre écart (`ESPACE_ENTRE_BLOCS`), donc rien ne s'additionne ici.
  blocs: { marginTop: Spacing.four },
  deconnexion: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  suppression: { alignItems: 'center', paddingTop: Spacing.three },
  /** Discret À DESSEIN : l'action est offerte, jamais mise en avant. */
  suppressionLibelle: { opacity: 0.6 },
});
