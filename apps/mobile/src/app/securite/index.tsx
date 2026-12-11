/**
 * securite.tsx — les clés d'accès du compte, depuis le téléphone (D156)
 * =====================================================================
 * **Ce que cet écran peut faire, et ce qu'il ne peut pas.** Lister, **renommer**
 * (R24.8, D278) et révoquer.
 * **Pas créer** : mesuré le 02/12, aucun module du SDK 58 n'expose les API
 * natives de clé d'accès (Apple `ASAuthorizationPlatformPublicKeyCredential
 * Provider`, Android Credential Manager) — `expo-local-authentication` ne fait
 * que la biométrie LOCALE (D154), ce qui est un tout autre mécanisme (D153 0B).
 *
 * **Et il n'envoie personne sur le site** (consigne permanente du 11/10 : ni
 * WebView, ni redirection, ni renvoi textuel). Il énonce un FAIT du protocole —
 * *une clé d'accès se crée dans le navigateur où on l'utilise* —, vrai de toutes
 * les clés d'accès, pas une excuse de Yamba.
 *
 * ── POURQUOI UN ÉCRAN ET PAS UN BLOC DANS PARAMÈTRES ────────────────────────
 * Une liste qui se charge, se révoque et demande un code e-mail n'est pas un
 * réglage : c'est une page. `parametres.tsx` ne porte que ce qui tient en une
 * rangée (D149), et y coller une liste à états rouvrirait la page à deux
 * destinations — ce que C3 venait de fermer.
 *
 * ── LA RÉVOCATION PASSE PAR LA FENÊTRE SUDO, COMME SUR LE SITE ──────────────
 * Retirer un moyen de se connecter est aussi sensible que changer de mot de
 * passe (D65). Un 403 `SUDO_REQUIRED` n'est pas un refus de légitimité : la
 * fenêtre s'est refermée, le code repart, et le geste est rejoué — la forme
 * exacte de `suppression-de-compte.tsx`.
 */

import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { ChampDeSaisie } from '@/components/reglages/champ-de-saisie';
import { CodeInput } from '@/components/code-input';
import { IdentityGate } from '@/components/identity-gate';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import { listerMesClefs, renommerUneClef, revoquerUneClef, type ClefDAcces } from '@/lib/api/passkeys.api';
import { demanderLeCodeSudo, verifierLeCodeSudo } from '@/lib/api/privacy.api';
import { ancienneteDe } from '@/lib/boite';
import {
  cleDeMessage,
  doitAvertirDeLaFragilite,
  etatDeLaPage,
  leNomChange,
  nomEnvoyable,
  NOM_LONGUEUR_MAXIMALE,
} from '@/lib/clefs-dacces';

/** **Pas un littéral parallèle** : la longueur vient du composant, sinon les
 *  deux dérivent au premier changement (la leçon de D110). */
import { CODE_LENGTH as LONGUEUR_DU_CODE } from '@/components/code-input';
import { revenir } from '@/lib/revenir';

/**
 * L'âge d'une clé, en deux mots. `ancienneteDe` est RÉUTILISÉ — il est durci
 * (une date illisible ou future rend « à l'instant » plutôt que `null`) et
 * recopier un formateur de date est le défaut qu'A224 lot 4 a compté quatre
 * fois dans ce dépôt.
 */
function valeurDAge(
  clef: ClefDAcces,
  t: (cle: string, valeurs?: Record<string, string | number | Date>) => string
): string {
  if (clef.lastUsedAt === null) return t('clefs.jamais');
  const age = ancienneteDe(clef.lastUsedAt, Date.now());
  return t(`clefs.age.${age.unite}`, { count: age.valeur });
}

function Contenu() {
  const t = useTranslations('tabs');
  const theme = useTheme();
  const [clefs, setClefs] = useState<ClefDAcces[] | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** **« rien » et « on ne sait pas » ne sont pas le même « rien »** : une lecture
   *  ratée ne doit pas se lire comme un compte sans clé (vu à l'écran, D156). */
  const [echec, setEchec] = useState(false);
  /** La clé dont le retrait attend un code — et la raison d'être de l'étape. */
  const [aRetirer, setARetirer] = useState<ClefDAcces | null>(null);
  const [code, setCode] = useState('');
  /**
   * La clé en cours de renommage, et le nom qu'on écrit (R24.8).
   *
   * **Deux états et pas un seul formulaire partagé** : le nom tapé appartient à
   * UNE clé. Un champ global aurait gardé le texte en changeant de cible, et
   * renommé la mauvaise — la famille du défaut de D106 (*un état dont la valeur
   * vide a deux sens*), ici sur un état dont la valeur PLEINE a deux cibles.
   */
  const [aRenommer, setARenommer] = useState<ClefDAcces | null>(null);
  const [nom, setNom] = useState('');

  const charger = useCallback(async () => {
    try {
      const { items } = await listerMesClefs();
      setClefs(items);
      setEchec(false);
    } catch (erreur) {
      // Un environnement sans clés d'accès (D153 bis 1A) n'est pas une panne :
      // la page le DIT, avec sa phrase, plutôt que de tourner indéfiniment.
      // **Mais elle ne prétend PAS que le compte n'a aucune clé** : on marque
      // l'échec, et l'état vide ne s'affiche pas.
      setEchec(true);
      setMessage(t(`clefs.${cleDeMessage(erreur instanceof ApiError ? erreur.code : null)}`));
    }
  }, [t]);

  useEffect(() => {
    void charger();
  }, [charger]);

  /** Première tentative : si la fenêtre sudo est ouverte, c'est fini ici. */
  const retirer = useCallback(
    async (clef: ClefDAcces) => {
      setOccupe(true);
      setMessage(null);
      try {
        const { noPasskeyLeft } = await revoquerUneClef(clef.id);
        setEchec(false);
        await charger();
        // `noPasskeyLeft` est une INFORMATION, pas un refus : retirer sa dernière
        // clé est permis, et le membre doit savoir ce qui lui reste.
        setMessage(t(noPasskeyLeft ? 'clefs.plusAucune' : 'clefs.retiree'));
      } catch (erreur) {
        const code = erreur instanceof ApiError ? erreur.code : null;
        if (code === 'SUDO_REQUIRED') {
          // On n'affiche PAS « sudo requis » : on ouvre la porte. *Un code
          // technique montré au membre est le défaut de D83.*
          try {
            await demanderLeCodeSudo();
            setARetirer(clef);
            setCode('');
          } catch {
            setMessage(t('clefs.erreurs.generic'));
          }
        } else {
          setMessage(t(`clefs.${cleDeMessage(code)}`));
        }
      } finally {
        setOccupe(false);
      }
    },
    [charger, t]
  );

  /** Deuxième tentative : le code ouvre la fenêtre, puis le geste repart. */
  const confirmer = useCallback(async () => {
    if (aRetirer === null) return;
    setOccupe(true);
    setMessage(null);
    try {
      await verifierLeCodeSudo(code);
      const { noPasskeyLeft } = await revoquerUneClef(aRetirer.id);
      setARetirer(null);
      await charger();
      setMessage(t(noPasskeyLeft ? 'clefs.plusAucune' : 'clefs.retiree'));
    } catch (erreur) {
      setMessage(t(`clefs.${cleDeMessage(erreur instanceof ApiError ? erreur.code : null)}`));
    } finally {
      setOccupe(false);
    }
  }, [aRetirer, charger, code, t]);

  /**
   * **R24.8 — ouvrir le renommage.** On referme la porte sudo au passage : deux
   * formulaires ouverts en même temps sur la même page poseraient la question
   * « lequel enregistre ? » à un membre qui ne l'a pas posée.
   */
  const ouvrirLeRenommage = useCallback((clef: ClefDAcces) => {
    setARetirer(null);
    setMessage(null);
    setARenommer(clef);
    // Le champ part REMPLI du nom actuel : renommer, c'est corriger un texte,
    // pas en retrouver un. Un champ vide obligerait à retaper ce qu'on garde.
    setNom(clef.name);
  }, []);

  /**
   * **Enregistrer le nom.** Trois décisions, et deux d'entre elles évitent un
   * appel réseau :
   *
   *   ① un nom blanc n'est pas envoyé — le serveur le refuserait
   *      (`MISSING_FIELDS`), et le bouton est déjà inerte ;
   *   ② un nom inchangé n'est pas envoyé — *un aller-retour qui n'apprend rien
   *      et un message « renommée » qui serait faux* ;
   *   ③ le reste part, et `PATCH` ne demande AUCUNE fenêtre sudo (lu dans
   *      `webauthn.controller.ts` : seule la révocation appelle `requireSudo`).
   */
  const enregistrerLeNom = useCallback(async () => {
    if (aRenommer === null || !nomEnvoyable(nom)) return;
    if (!leNomChange(aRenommer.name, nom)) {
      setARenommer(null);
      setMessage(t('clefs.nomInchange'));
      return;
    }
    setOccupe(true);
    setMessage(null);
    try {
      await renommerUneClef(aRenommer.id, nom);
      setARenommer(null);
      await charger();
      setMessage(t('clefs.renommee'));
    } catch (erreur) {
      setMessage(t(`clefs.${cleDeMessage(erreur instanceof ApiError ? erreur.code : null)}`));
    } finally {
      setOccupe(false);
    }
  }, [aRenommer, charger, nom, t]);

  /**
   * **UN GESTE IRRÉVERSIBLE SE CONFIRME, et la confirmation est celle du
   * SYSTÈME** (D143 : un contrôle que le système fournit est utilisé, pas
   * redessiné). Sans elle, un pouce qui vise une rangée retirerait un moyen de
   * se connecter — et la rangée voisine n'est qu'à 48 pt.
   */
  const demanderLeRetrait = useCallback(
    (clef: ClefDAcces) => {
      Alert.alert(t('clefs.confirmerTitre'), t('clefs.confirmerCorps', { nom: clef.name }), [
        { text: t('clefs.codeAnnuler'), style: 'cancel' },
        { text: t('clefs.retirer'), style: 'destructive', onPress: () => void retirer(clef) },
      ]);
    },
    [retirer, t]
  );

  /**
   * **R24.8 — UNE RANGÉE QUI PORTE DEUX GESTES DEMANDE LEQUEL.**
   *
   * Avant, toucher une clé la retirait (après confirmation) : le geste unique
   * pouvait rester implicite. Deux gestes ne peuvent pas — et *un appui long,
   * un balayage ou une icône de crayon sont des gestes qu'il faut deviner*.
   * On ouvre donc un menu du SYSTÈME (D143 : un contrôle que le système fournit
   * est utilisé, pas redessiné), qui nomme la clé concernée.
   *
   * **Et le menu ne REMPLACE PAS la confirmation du retrait.** Un menu est une
   * liste de choix, pas une confirmation : le pouce qui vise « Renommer » et
   * touche « Retirer » supprimerait un moyen de se connecter. Le retrait garde
   * donc ses deux temps — la doctrine du dépôt sur les gestes irréversibles.
   */
  const gestesSurLaClef = useCallback(
    (clef: ClefDAcces) => {
      Alert.alert(t('clefs.gestesTitre'), t('clefs.gestesCorps', { nom: clef.name }), [
        { text: t('clefs.codeAnnuler'), style: 'cancel' },
        { text: t('clefs.renommer'), onPress: () => ouvrirLeRenommage(clef) },
        { text: t('clefs.retirer'), style: 'destructive', onPress: () => demanderLeRetrait(clef) },
      ]);
    },
    [demanderLeRetrait, ouvrirLeRenommage, t]
  );

  const etat = etatDeLaPage({ clefs, echec });
  const fragile = clefs !== null && doitAvertirDeLaFragilite(clefs);

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <EnTeteDePage
            retour={t('clefs.retour')}
            titre={t('clefs.titre')}
          />
          <ThemedText type="small" style={styles.intro}>
            {t('clefs.intro')}
          </ThemedText>

          {message !== null && (
            <ThemedText type="small" style={styles.message} accessibilityRole="alert">
              {message}
            </ThemedText>
          )}

          {etat === 'chargement' && (
            <View style={styles.attente}>
              <ActivityIndicator />
            </View>
          )}

          {/* Un état vide se DIT. *Un écran vide sans phrase se lit comme un
              chargement qui n'a jamais fini.* */}
          {etat === 'vide' && (
            <ThemedText type="small" style={styles.vide}>
              {t('clefs.aucune')}
            </ThemedText>
          )}

          {fragile && (
            <ThemedText type="small" style={styles.fragile}>
              {t('clefs.fragile')}
            </ThemedText>
          )}

          {etat === 'liste' && clefs !== null && (
            <View style={styles.bloc}>
              {/* **R24.1 / D276 — LA PORTE DU MOT DE PASSE, EN TÊTE.**
                  Le téléphone savait RÉINITIALISER un mot de passe par code et
                  pas le CHANGER : un membre qui le connaissait devait passer par
                  « je l'ai oublié ». *Le chemin de secours servait de chemin
                  normal.* C'est le geste le plus attendu de cette page, donc il
                  vient avant la liste des clés. */}
              <BlocDeReglages>
                <RangeeDeReglage
                  icone="cadenas"
                  libelle={t('motDePasse.rangee')}
                  valeur={t('motDePasse.rangeeValeur')}
                  onPressAction={() => router.push('/securite/mot-de-passe')}
                />
                {/* **R24.2 / D277 — LES APPAREILS CONNECTÉS.** C'est la page
                    qu'on ouvre quand on craint qu'un autre ait sa session, et
                    quatre routes la servaient depuis D78 sans qu'aucun écran ne
                    les appelle. Elle vient après le mot de passe : on change son
                    secret d'abord, on ferme les sessions ensuite. */}
                <RangeeDeReglage
                  icone="cle"
                  libelle={t('appareils.rangee')}
                  onPressAction={() => router.push('/securite/appareils')}
                />
                {/* **R24.7 / D281 — L'ADRESSE QUI SERT À SE CONNECTER.**
                    Elle était AFFICHÉE dans la carte de compte de Paramètres et
                    corrigeable nulle part — alors que la connexion par code
                    arrive dans cette boîte : *un membre qui perd l'accès à sa
                    boîte perd l'accès à son compte.*

                    Elle est ICI et pas dans « Mes données » pour trois raisons
                    qui convergent : c'est un **identifiant de connexion**, le
                    serveur la range avec le mot de passe et les sessions
                    (`account.controller.ts`), et la changer **déconnecte les
                    autres appareils**. La mettre ailleurs en aurait fait une
                    préférence. */}
                <RangeeDeReglage
                  icone="courriel"
                  libelle={t('adresseEmail.rangee')}
                  onPressAction={() => router.push('/securite/adresse-email')}
                />
              </BlocDeReglages>

              <BlocDeReglages titre={t('clefs.listeTitre')} pied={t('clefs.listeAide')} retrait={0}>
                {clefs.map((clef) => (
                  <RangeeDeReglage
                    key={clef.id}
                    icone="cle"
                    libelle={clef.name}
                    /* **UNE VALEUR DE RANGÉE EST COURTE** (D154, mesuré à l'écran :
                       une phrase à droite tronque le libellé). L'âge tient en
                       « il y a 3 j » ; `ancienneteDe` rend une UNITÉ et un NOMBRE,
                       et c'est le dictionnaire qui écrit la phrase — un nombre
                       s'écrit dans la langue de celui qui le lit (D108). */
                    valeur={valeurDAge(clef, t)}
                    onPressAction={() => gestesSurLaClef(clef)}
                  />
                ))}
              </BlocDeReglages>
            </View>
          )}

          {/* R24.8 — le renommage. **Aucun code demandé** : renommer ne retire
              aucun pouvoir, et le serveur ne l'exige pas. */}
          {aRenommer !== null && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('clefs.renommerTitre')}</ThemedText>
              <ThemedText type="small">{t('clefs.renommerAide')}</ThemedText>
              <ChampDeSaisie
                libelle={t('clefs.renommerChamp')}
                valeur={nom}
                onChangeAction={setNom}
                exemple={t('clefs.renommerExemple')}
                /* **Le plafond est ici, et il est structurel.** Le serveur
                   TRONQUE à 60 sans rien refuser : laisser taper 70 caractères
                   en garderait 60 sans le dire. `autoComplete` est absent — il
                   n'existe aucune valeur pour « nom que tu donnes à un objet »,
                   et une valeur au hasard ferait proposer un nom de personne. */
                maxLongueur={NOM_LONGUEUR_MAXIMALE}
                compteur={`${nom.length}/${NOM_LONGUEUR_MAXIMALE}`}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !nomEnvoyable(nom) || occupe }}
                disabled={!nomEnvoyable(nom) || occupe}
                onPress={() => void enregistrerLeNom()}>
                <ThemedText type="linkPrimary">{t('clefs.renommerEnregistrer')}</ThemedText>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setARenommer(null)}>
                <ThemedText type="small">{t('clefs.codeAnnuler')}</ThemedText>
              </Pressable>
            </View>
          )}

          {/* La porte sudo, exactement comme dans `suppression-de-compte.tsx`. */}
          {aRetirer !== null && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('clefs.codeTitre')}</ThemedText>
              <ThemedText type="small">{t('clefs.codeIntro', { nom: aRetirer.name })}</ThemedText>
              <CodeInput
                value={code}
                onChangeAction={setCode}
                accessibilityLabel={t('clefs.codeTitre')}
                palette={{ card: theme.backgroundElement, border: theme.backgroundSelected, digit: theme.text }}
                /* Le code arrive par e-mail : il se COLLE, il ne se dicte pas. */
                autofill
                autoFocus
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: code.length < LONGUEUR_DU_CODE || occupe }}
                disabled={code.length < LONGUEUR_DU_CODE || occupe}
                onPress={() => void confirmer()}>
                <ThemedText type="linkPrimary">{t('clefs.codeConfirmer')}</ThemedText>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setARetirer(null)}>
                <ThemedText type="small">{t('clefs.codeAnnuler')}</ThemedText>
              </Pressable>
            </View>
          )}

          {/* Où une clé se CRÉE — un fait du protocole, pas un renvoi au site. */}
          <ThemedText type="small" style={styles.note}>
            {t('clefs.ouCreer')}
          </ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

export default function EcranDeSecurite() {
  // D104 1A — la sortie se passe à la PORTE : un visiteur voit la porte, jamais
  // le contenu, donc jamais le bouton qui s'y trouve.
  return (
    <IdentityGate destination="parametres" onDismiss={() => revenir()}>
      <Contenu />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  // D201 — le gabarit d'un écran poussé n'a qu'un domicile (`lib/gabarit-de-page.ts`).
  contenu: { ...ContenuDePagePoussee },
  intro: { marginTop: Spacing.two },
  message: { marginTop: Spacing.three },
  attente: { marginTop: Spacing.five, alignItems: 'center' },
  vide: { marginTop: Spacing.four },
  fragile: { marginTop: Spacing.three },
  bloc: { marginTop: Spacing.four, gap: Spacing.two },
  note: { marginTop: Spacing.five, opacity: 0.7 },
});
