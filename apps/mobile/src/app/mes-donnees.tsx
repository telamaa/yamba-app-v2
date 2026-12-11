/**
 * mes-donnees.tsx — emporter ses données, en natif (R24.5, D279)
 * ==============================================================
 * **DES DEUX DROITS RGPD, L'APP N'OFFRAIT QUE L'IRRÉVERSIBLE.**
 * `/suppression-de-compte` existait, avec son bouton en pied de Paramètres ;
 * `POST /auth/me/data-export` n'était appelé par aucune ligne du mobile, alors
 * que le site fait les deux depuis D63. *Offrir la suppression sans l'export,
 * c'est n'offrir que celui des deux droits qu'on ne peut pas reprendre* — et
 * c'est pire qu'une fonction absente, parce que l'écran a l'air complet.
 *
 * ── LE GESTE NATIF N'EST PAS LE GESTE DU NAVIGATEUR ─────────────────────────
 * Le serveur répond `Content-Disposition: attachment` et le site fabrique un
 * `<a download>`. Sur un téléphone, l'équivalent n'est pas un téléchargement :
 * c'est **écrire un fichier, puis le passer à la feuille de partage du
 * système** — « Enregistrer dans Fichiers », Mail, AirDrop. *Copier le WIDGET
 * de l'autre front est la mauvaise façon d'obtenir la parité* (D101) : on
 * partage le DROIT, pas le mécanisme.
 *
 * ── LE FICHIER VA DANS LE CACHE, ET C'EST VOULU ─────────────────────────────
 * `Paths.cache` : le système peut le reprendre quand la place manque, et c'est
 * exactement ce qu'on veut. **L'app n'est pas un classeur** — le fichier existe
 * le temps que le membre choisisse où le ranger. L'écrire dans `Paths.document`
 * en ferait une copie permanente des données personnelles du membre *dans
 * l'app*, c'est-à-dire l'inverse du but d'un export.
 *
 * ── CE QUE CET ÉCRAN NE DÉCIDE PAS ──────────────────────────────────────────
 * **Le plafond d'un export par 24 heures.** Il est tenu par le serveur, qui le
 * vérifie AVANT même d'exiger la fenêtre sudo. L'écran tente, puis EXPLIQUE le
 * refus avec la date que le serveur a donnée. *Une limite recopiée côté client
 * devient une seconde vérité — et la mauvaise, puisqu'elle dépend de l'horloge
 * de l'appareil.*
 */

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { CodeInput } from '@/components/code-input';
import { IdentityGate } from '@/components/identity-gate';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/client';
import { demanderLeCodeSudo, exporterMesDonnees, verifierLeCodeSudo } from '@/lib/api/privacy.api';
import {
  delaiAvant,
  gesteDuBouton,
  nomDeFichierPropose,
  RUBRIQUES,
  suiteDeLExport,
  type DelaiAvant,
  type EtatDeLExport,
} from '@/lib/export-de-mes-donnees';
/* **LES PHRASES DES REFUS DE CODE NE SONT PAS RÉÉCRITES.** `cleDuRefus` rend une
   clé COMPLÈTE de l'espace `auth` (« otp.errors.OTP_EXPIRED »), qui sert cinq
   parcours depuis D97 — en réécrire une sixième version dans `donnees.json`
   aurait été exactement la faute que D276 avait évitée. */
import { cleDuRefus, codeEnvoyable } from '@/lib/fenetre-sudo';
import { revenir } from '@/lib/revenir';

function Contenu() {
  const t = useTranslations('donnees');
  const ta = useTranslations('auth');
  const theme = useTheme();
  const [etat, setEtat] = useState<EtatDeLExport>('pret');
  const [message, setMessage] = useState<string | null>(null);
  const [code, setCode] = useState('');
  /** Le délai annoncé par le SERVEUR (`nextAt`), jamais calculé à partir d'une
   *  règle locale. `null` quand la date est illisible ou déjà passée. */
  const [delai, setDelai] = useState<DelaiAvant | null>(null);
  const [nomDuFichier, setNomDuFichier] = useState<string | null>(null);

  /**
   * **Écrire le fichier, puis le proposer.** Deux gestes et pas un : le fichier
   * existe sur l'appareil même si la feuille de partage n'est pas disponible
   * (`isAvailableAsync` répond `false`), et l'écran le DIT alors avec une autre
   * phrase. *Un écran qui annonce « prêt » sans dire où est le fichier laisse
   * chercher.*
   */
  const remettreLeFichier = useCallback(
    async (texte: string, enTete: string | null) => {
      const nom = nomDeFichierPropose(enTete);
      const fichier = new File(Paths.cache, nom);
      await fichier.write(texte);
      setNomDuFichier(nom);
      setEtat('remis');
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fichier.uri, {
          mimeType: 'application/json',
          // Sur iOS, l'UTI décide des applications proposées : sans elle, un
          // `.json` est offert comme binaire opaque et « Fichiers » disparaît.
          UTI: 'public.json',
          dialogTitle: t('titre'),
        });
        setMessage(t('remis', { nom }));
        return;
      }
      setMessage(t('remisSansPartage', { nom }));
    },
    [t]
  );

  /**
   * **La phrase d'un refus, et elle ne vient pas d'ici quand elle existe
   * ailleurs.** `cleDuRefus` rend une clé de l'espace `auth` ; seul le cas
   * générique est dit avec les mots de cet écran.
   */
  const phraseDuRefus = useCallback(
    (code_: string | null) => {
      const cle = cleDuRefus(code_);
      return cle === 'common.errors.generic' ? t('erreurs.generic') : ta(cle);
    },
    [t, ta]
  );

  /** Ce que l'on fait d'un refus — la forme de D156, et elle ne montre jamais un code. */
  const traiterLeRefus = useCallback(
    async (erreur: unknown) => {
      // **`'INCONNU'` et non `null` quand ce n'est pas une `ApiError`** : `null`
      // veut dire « aucun refus » pour la règle partagée, et une panne réseau
      // serait alors classée « le geste est passé ». *Un silence n'est pas un
      // oui* — la leçon de R18 sur les trois issues du rafraîchissement.
      const code_ = erreur instanceof ApiError ? erreur.code : 'INCONNU';
      const suite = suiteDeLExport(code_);
      if (suite.suite === 'ouvrirLaFenetre') {
        try {
          await demanderLeCodeSudo();
          setCode('');
          setEtat('code');
        } catch {
          setEtat('pret');
          setMessage(t('erreurs.generic'));
        }
        return;
      }
      if (suite.suite === 'plafonne') {
        // La date vient du SERVEUR. On ne la recalcule pas, on la LIT.
        const nextAt = erreur instanceof ApiError ? erreur.details?.nextAt : null;
        setDelai(delaiAvant(nextAt, Date.now()));
        setEtat('plafonne');
        setMessage(null);
        return;
      }
      setEtat('pret');
      setMessage(phraseDuRefus(code_));
    },
    [phraseDuRefus, t]
  );

  /** Première tentative : si la fenêtre sudo est ouverte, c'est fini ici. */
  const demander = useCallback(async () => {
    setEtat('en-cours');
    setMessage(null);
    try {
      const { texte, enTete } = await exporterMesDonnees();
      await remettreLeFichier(texte, enTete);
    } catch (erreur) {
      await traiterLeRefus(erreur);
    }
  }, [remettreLeFichier, traiterLeRefus]);

  /** Deuxième tentative : le code ouvre la fenêtre, puis le geste repart. */
  const confirmer = useCallback(async () => {
    setEtat('en-cours');
    setMessage(null);
    try {
      await verifierLeCodeSudo(code);
      const { texte, enTete } = await exporterMesDonnees();
      await remettreLeFichier(texte, enTete);
    } catch (erreur) {
      await traiterLeRefus(erreur);
    }
  }, [code, remettreLeFichier, traiterLeRefus]);

  const geste = gesteDuBouton(etat);

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <EnTeteDePage retour={t('retour')} titre={t('titre')} />
          <ThemedText type="small" style={styles.intro}>
            {t('intro')}
          </ThemedText>

          {/* **CE QUE L'EXPORT CONTIENT EST ÉNONCÉ, et la liste vient du
              contrat.** `DataExportSchema` déclare ces dix-huit rubriques ; une
              fiche confronte les deux, donc une 19ᵉ rubrique servie fait rougir.
              *Un écran qui annonce « dix-huit rubriques » sans les nommer
              n'apprend rien.* */}
          <BlocDeReglages titre={t('contenuTitre')} pied={t('contenuAide')} retrait={0}>
            {RUBRIQUES.map((rubrique) => (
              <RangeeDeReglage key={rubrique} icone="document" libelle={t(`rubriques.${rubrique}`)} />
            ))}
          </BlocDeReglages>

          {message !== null && (
            <ThemedText type="small" style={styles.message} accessibilityRole="alert">
              {message}
            </ThemedText>
          )}

          {/* Le plafond : un ÉTAT, pas un message. Redemander avant `nextAt`
              n'a aucun sens — *un bouton qui mène à un refus connu d'avance
              n'est pas un bouton, c'est un piège.* */}
          {etat === 'plafonne' && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('plafonneTitre')}</ThemedText>
              <ThemedText type="small" accessibilityRole="alert">
                {delai === null
                  ? t('plafonneSansDate')
                  : t(`plafonne.${delai.unite}`, { count: delai.valeur })}
              </ThemedText>
            </View>
          )}

          {geste === 'demander' && (
            <Pressable
              accessibilityRole="button"
              style={styles.action}
              onPress={() => void demander()}>
              <ThemedText type="linkPrimary">{t('demander')}</ThemedText>
            </Pressable>
          )}

          {etat === 'en-cours' && (
            <ThemedText type="small" style={styles.action} accessibilityRole="alert">
              {t('preparation')}
            </ThemedText>
          )}

          {/* La porte sudo, exactement comme dans `securite/index.tsx`. */}
          {etat === 'code' && (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{t('codeTitre')}</ThemedText>
              <ThemedText type="small">{t('codeIntro')}</ThemedText>
              <CodeInput
                value={code}
                onChangeAction={setCode}
                accessibilityLabel={t('codeTitre')}
                palette={{
                  card: theme.backgroundElement,
                  border: theme.backgroundSelected,
                  digit: theme.text,
                }}
                /* Le code arrive par e-mail : il se COLLE, il ne se dicte pas. */
                autofill
                autoFocus
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !codeEnvoyable(code) }}
                disabled={!codeEnvoyable(code)}
                onPress={() => void confirmer()}>
                <ThemedText type="linkPrimary">{t('codeConfirmer')}</ThemedText>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setEtat('pret')}>
                <ThemedText type="small">{t('codeAnnuler')}</ThemedText>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

export default function EcranDeMesDonnees() {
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
  // D201 — le gabarit d'un écran poussé n'a qu'un domicile.
  contenu: { ...ContenuDePagePoussee },
  intro: { marginTop: Spacing.two },
  message: { marginTop: Spacing.three },
  bloc: { marginTop: Spacing.four, gap: Spacing.two },
  action: { marginTop: Spacing.four },
});
