/**
 * versements.tsx — le compte de versement du Voyageur, sur le téléphone (D168 lot 1b)
 * ====================================================================================
 * Le serveur sait depuis le lot 1a dire LEQUEL des cinq états décrit un compte.
 * Jusqu'ici le téléphone n'avait aucun écran pour l'entendre : `parametres.tsx`
 * nommait « compte de versement » parmi les six groupes sans destination native.
 * Celui-ci est le premier des six à arriver.
 *
 * ── POURQUOI UN NAVIGATEUR S'OUVRE ICI, ET POURQUOI CE N'EST PAS UN RENVOI AU SITE ──
 * La consigne permanente du 11/10 est claire : ni WebView, ni redirection, ni
 * renvoi textuel au site. Cet écran l'honore, et la nuance tient à un FAIT
 * vérifié dans la documentation Stripe le 04/12/2026, pas à un arbitrage de
 * confort :
 *
 * ① **« L'inscription hébergée par Stripe n'est prise en charge que dans les
 * navigateurs Web. Vous ne pouvez pas l'utiliser dans des vues Web intégrées à
 * des applications mobiles ou de bureau. »** Une WebView est donc interdite par
 * Stripe lui-même — ce n'est pas nous qui renonçons au natif, c'est le
 * prestataire qui refuse la vue embarquée.
 *
 * ② L'exemple iOS de la documentation Stripe ouvre un `SFSafariViewController`,
 * son exemple Android un `CustomTabsIntent`. C'est exactement ce que
 * `WebBrowser.openAuthSessionAsync` enveloppe (iOS :
 * `ASWebAuthenticationSession`, Android : Custom Tabs). On fait donc ce que le
 * prestataire prescrit, avec le composant système, pas une page de Yamba.
 *
 * ③ **Et le SDK natif de Stripe n'y changerait rien** : les composants intégrés
 * Connect existent bien en Swift et en Kotlin, mais leur propre documentation
 * dit de l'inscription de compte que « les comptes connectés verront s'afficher
 * une vue web authentifiée dans votre application » et que « vous ne pouvez pas
 * personnaliser le composant intégré pour éliminer ces vues web ». *Il n'existe
 * aucun onboarding Stripe entièrement natif, à aucun prix* — et ce SDK est un
 * framework Swift sans liaison React Native, hors de portée d'Expo Go.
 *
 * C'est donc la forme de `securite.tsx` : un FAIT du protocole, vrai de toute
 * plateforme qui encaisse de l'argent, et non une excuse de Yamba. Ce qui RESTE
 * natif, et c'est l'essentiel : l'état du compte, sa phrase, son geste, la
 * décision de l'ouvrir.
 *
 * ── LE RETOUR NE DIT JAMAIS « RÉUSSI », DONC ON RELIT TOUJOURS ──────────────
 * Deux phrases de la même documentation commandent la fin de ce fichier :
 * **« Aucun état n'est transmis avec cette URL »** (l'URL de retour), et, dans
 * l'exemple Swift, **« the user may have closed the SFSafariViewController
 * instance before a redirect occurred. Sync with your backend to confirm the
 * correct state »**.
 *
 * Donc `relire()` est appelé sur les TROIS issues — `success`, `cancel`,
 * `dismiss` — et c'est la seule mécanique de correction. Le rebond par
 * `yamba://versements` ne sert qu'à refermer la feuille tout seul quand il
 * fonctionne ; dans Expo Go, où le schéma est `exp://`, il ne fonctionne pas, le
 * membre ferme à la main, et **l'écran se met à jour pareil**. *Un confort qui
 * tombe en panne ne doit pas emporter la correction avec lui.*
 */

import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { CodeInput, CODE_LENGTH as LONGUEUR_DU_CODE } from '@/components/code-input';
import { IdentityGate } from '@/components/identity-gate';
import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { ESPACE_ENTRE_BLOCS, RAYON_DE_BLOC } from '@/lib/gabarit-de-reglages';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { libelleDuCorridor } from '@/lib/ville-et-pays';
import { ApiError } from '@/lib/api/client';
import {
  lireLEtatDeVersement,
  ouvrirLaConfigurationDeVersement,
  enregistrerLeCompteBancaire,
  ouvrirLeTableauDeBordDeVersement,
  type EtatDeVersementServi,
} from '@/lib/api/carrier.api';
import { demanderLeCodeSudo, verifierLeCodeSudo } from '@/lib/api/privacy.api';
import {
  cleDuRefus,
  estSansIssue,
  proposerUnNouveauCode,
} from '@/lib/fenetre-sudo';
import {
  apparenceDeVersement,
  cleDeLEtat,
  nombreDExigences,
  type GesteDeVersement,
} from '@/lib/etat-de-versement';
import { CarteDeSynthese } from '@/components/versements/carte-de-synthese';
import { CarteDeSection } from '@/components/versements/carte-de-section';
import { ConfirmationDuRib } from '@/components/versements/confirmation-du-rib';
import { longueurAttendueDeLIban, normaliserLIban, paysDeLIban } from '@/lib/versements/iban';
import { CarteDuCompteBancaire } from '@/components/versements/carte-du-compte-bancaire';
import { FormulaireDeRib, type SaisieDuRib } from '@/components/versements/formulaire-de-rib';
import { laSaisieDuRibEstPossible, tokeniserLeRib } from '@/lib/rib-tokenise';
import { PastilleDEtat } from '@/components/versements/pastille-detat';
import { TONS_DE_LA_LEGENDE } from '@/components/versements/grille-du-calendrier';
import { GrilleDuCalendrier } from '@/components/versements/grille-du-calendrier';
import { LigneDeVirement } from '@/components/versements/ligne-de-virement';
import { lireMonBilan, type Bilan } from '@/lib/api/bilan.api';
import { intlTagFor } from '@/lib/number-format';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { synthetiser } from '@/lib/versements/synthese-des-versements';
import {
  dernierVirementJoue, historiqueParMois, versementsActifs, versementsEnMediation,
  type LigneDeVersement as LigneServie,
} from '@/lib/versements/lignes-de-versement';
import { prochaineMiseADisposition, tonDeLaLigne } from '@/lib/versements/etapes-du-virement';
import { construireLeMois, moisCourant, moisVoisin } from '@/lib/versements/mois-du-calendrier';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { lireLeCalendrier } from '@/lib/calendrier-de-versement'; // R41.14 ③ / D326
import { lireLeCompteBancaire } from '@/lib/compte-bancaire-servi'; // R43.1 / D333
import { habillageDuTon } from '@/lib/ton-du-statut';
import { revenir } from '@/lib/revenir';

/**
 * L'adresse de retour. **Une CONSTANTE, et c'est une décision de sécurité.**
 * La page de rappel du site rebondit vers elle ; si l'application avait envoyé
 * son adresse au serveur pour la faire replacer dans l'URL, cette page
 * deviendrait une redirection ouverte — n'importe qui pourrait fabriquer un lien
 * de rappel renvoyant ailleurs. Rien ne voyage : les deux côtés connaissent la
 * même chaîne, et une fiche vérifie qu'ils l'écrivent pareil.
 */
const RETOUR_DANS_L_APP = 'yamba://versements';

/** Les trois gestes qui ouvrent le formulaire Stripe. `aucun` n'ouvre rien. */
const GESTES_QUI_OUVRENT: readonly GesteDeVersement[] = ['configurer', 'reprendre', 'corriger'];

function Contenu() {
  const t = useTranslations('versements');
  /**
   * **Les mots d'un code par e-mail ne sont pas ceux de cet écran.** Ils vivent
   * dans `auth`, servis aux cinq parcours d'auth depuis D97 : les recopier ici
   * en ferait une seconde version à garder en phase (D110).
   */
  const locale = useLocale();
  const ta = useTranslations('auth');
  /** R43.1 / D333 — les mots de la banque, partagés avec le Bilan. */
  const tb = useTranslations('banque');
  const theme = useTheme();
  const sombre = useColorScheme() === 'dark';

  const [etat, setEtat] = useState<EtatDeVersementServi | null>(null);
  /**
   * **« on n'a pas encore lu » et « on n'a pas RÉUSSI à lire » ne sont pas le
   * même vide** — le défaut vu à l'écran dans D156, et qui ferait ici bien pire :
   * un échec de lecture présenté comme « compte à créer » enverrait dans un
   * formulaire d'inscription quelqu'un dont le compte est peut-être déjà actif.
   */
  const [echec, setEchec] = useState(false);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  /** Le mois affiché par le calendrier, en UTC. Le membre en est maître ensuite. */
  const [moisAffiche, setMoisAffiche] = useState<string>(() => moisCourant());
  const [jourChoisi, setJourChoisi] = useState<string | null>(null);
  /**
   * **R77.8 — la synthèse cède la place dès qu'on ouvre un détail.** Les
   * maquettes le montrent : le total reste lisible en barre, et l'écran donne
   * la place à ce qu'on vient de demander. *Un résumé qui ne cède jamais la
   * place finit par occuper l'écran de quelqu'un qui lit autre chose.*
   */
  const [sectionOuverte, setSectionOuverte] = useState(false);
  /** R77.9 — le formulaire de RIB, déplié dans la carte bancaire. */
  const [ribOuvert, setRibOuvert] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** Le tableau de bord attend un code : la fenêtre sudo s'est refermée (D65). */
  const [codeAttendu, setCodeAttendu] = useState(false);
  /**
   * ⛔ **LE JETON ATTEND LA PORTE SUDO — JAMAIS L'IBAN.**
   *
   * Changer son compte bancaire est un geste sensible : le serveur répond
   * `SUDO_REQUIRED` et envoie un code par e-mail (D65). Il faut donc garder de
   * quoi REJOUER le geste une fois le code validé — et la question est : garder
   * quoi ?
   *
   * La réponse évidente serait « la saisie », pour la renvoyer telle quelle.
   * **C'est la mauvaise.** La tokenisation a déjà eu lieu : l'IBAN est parti
   * chez Stripe et n'est plus nécessaire. Ce qu'on garde est le **jeton**, à
   * usage unique et de courte vie, qui ne contient aucune coordonnée bancaire.
   *
   * > *Ce qu'on n'a pas besoin de garder, on ne le garde pas* — et le
   * > formulaire s'efface à l'instant même, au lieu d'attendre le code avec un
   * > IBAN à l'écran.
   */
  const [jetonEnAttente, setJetonEnAttente] = useState<string | null>(null);
  const [code, setCode] = useState('');
  /** Le dernier refus du serveur — il décide du message ET des gestes offerts. */
  const [refus, setRefus] = useState<string | null>(null);

  /**
   * **R77 — LE PORTEFEUILLE, À CÔTÉ DU STATUT, ET JAMAIS À SA PLACE.**
   *
   * Deux lectures indépendantes, et c'est délibéré : `GET /me/wallet` (A83)
   * sert l'ARGENT, `.../stripe/status` sert l'ÉTAT DU COMPTE. *Un compte actif
   * et un virement refusé peuvent coexister* — critère d'acceptation de la
   * refonte —, donc un échec sur l'un ne doit pas effacer l'autre.
   *
   * ⛔ Chacune a donc son propre `catch` : une erreur de portefeuille laisse
   * `bilan` à `null` et l'écran montre l'état du compte quand même. *Un écran
   * d'argent qui disparaît en entier parce qu'un seul appel a échoué en dit
   * moins que celui qui montre ce qu'il sait.*
   */
  const relire = useCallback(async () => {
    const [statut, portefeuille] = await Promise.allSettled([
      lireLEtatDeVersement(),
      lireMonBilan(),
    ]);
    if (statut.status === 'fulfilled') { setEtat(statut.value); setEchec(false); }
    else setEchec(true);
    setBilan(portefeuille.status === 'fulfilled' ? portefeuille.value : null);
  }, []);

  useEffect(() => {
    void relire();
  }, [relire]);

  /**
   * Ouvrir le formulaire d'inscription. Le lien est fabriqué à CHAQUE geste :
   * la documentation Stripe le dit à usage unique et de durée très courte, donc
   * il ne se met pas en cache et ne se réutilise pas.
   */
  const ouvrirLeFormulaire = useCallback(async () => {
    if (occupe) return;
    setOccupe(true);
    setMessage(null);
    try {
      const { url } = await ouvrirLaConfigurationDeVersement();
      if (typeof url !== 'string' || url.length === 0) {
        setMessage(t('ouverture.echec'));
        return;
      }
      await WebBrowser.openAuthSessionAsync(url, RETOUR_DANS_L_APP);
      // **AUCUN test sur l'issue, et c'est voulu** : voir l'en-tête. Succès,
      // annulation ou fermeture, le serveur seul sait où en est le compte.
      setMessage(t('ouverture.revenu'));
      await relire();
    } catch {
      setMessage(t('ouverture.echec'));
    } finally {
      setOccupe(false);
    }
  }, [occupe, relire, t]);

  /** Le tableau de bord Stripe Express, pour un compte déjà actif. */
  /**
   * **R77.9 — ENREGISTRER UN NOUVEAU COMPTE BANCAIRE.**
   *
   * Trois étapes, et **la première ne passe pas par nos serveurs** :
   *   ① le SDK de Stripe tokenise l'IBAN **sur l'appareil** ;
   *   ② le jeton part au serveur de Yamba, qui l'attache au compte Connect ;
   *   ③ on relit l'état — *le serveur seul sait où en est le compte* (la règle
   *      de cet écran depuis D168).
   *
   * ⛔ Aucun message d'erreur de Stripe n'est rendu tel quel : il est en
   * anglais et technique. *Un refus porte un code, et c'est le front qui le dit
   * dans la langue du membre* (A146, D83).
   */
  const enregistrerLeRib = useCallback(async (saisie: SaisieDuRib): Promise<boolean> => {
    if (occupe) return false;
    setOccupe(true);
    setMessage(null);
    try {
      const devise = bilan?.carrier.currencyCode ?? 'EUR';
      const tokenise = await tokeniserLeRib(saisie, devise);
      if (!tokenise.ok) {
        setMessage(t(tokenise.cle === 'indisponible' ? 'rib.indisponible' : 'rib.refus'));
        return false;
      }
      try {
        await enregistrerLeCompteBancaire(tokenise.jeton);
      } catch (erreur) {
        if (erreur instanceof ApiError && erreur.code === 'SUDO_REQUIRED') {
          // La porte s'ouvre et le JETON attend derrière — pas l'IBAN, qui n'a
          // plus de raison d'exister (voir `jetonEnAttente`).
          try {
            await demanderLeCodeSudo();
            setJetonEnAttente(tokenise.jeton);
            setRibOuvert(false);
            setCodeAttendu(true);
            setCode('');
            // `true` : *la saisie peut être effacée.* Ce n'est pas « c'est
            // enregistré » — c'est « cet IBAN ne sert plus à rien ».
            return true;
          } catch {
            setMessage(t('rib.refus'));
            return false;
          }
        }
        setMessage(t('rib.refus'));
        return false;
      }
      setRibOuvert(false);
      setMessage(t('rib.enregistre'));
      await relire();
      return true;
    } finally {
      setOccupe(false);
    }
  }, [bilan, occupe, relire, t]);

  const ouvrirLeTableauDeBord = useCallback(async () => {
    if (occupe) return;
    setOccupe(true);
    setMessage(null);
    try {
      const { url } = await ouvrirLeTableauDeBordDeVersement();
      if (typeof url !== 'string' || url.length === 0) {
        setMessage(t('ouverture.echec'));
        return;
      }
      setCodeAttendu(false);
      await WebBrowser.openBrowserAsync(url);
    } catch (erreur) {
      // On n'affiche PAS « sudo requis » : on ouvre la porte (D83 — un code
      // technique ne se montre jamais au membre).
      if (erreur instanceof ApiError && erreur.code === 'SUDO_REQUIRED') {
        try {
          await demanderLeCodeSudo();
          setCodeAttendu(true);
          setCode('');
        } catch {
          setMessage(t('ouverture.echec'));
        }
      } else {
        setMessage(t('ouverture.echec'));
      }
    } finally {
      setOccupe(false);
    }
  }, [occupe, t]);

  /**
   * Le code reçu ouvre la fenêtre, puis le geste repart — forme de D156.
   *
   * **D200 — LE REFUS SE LIT, il ne s'avale plus.** Ce `catch` était muet :
   * un code faux, un code expiré, une saisie bloquée et une session
   * introuvable donnaient la même phrase — « Impossible d'ouvrir le
   * formulaire ». Le membre ne pouvait pas savoir s'il devait retaper,
   * redemander un code, ou se reconnecter.
   *
   * Les phrases existaient déjà, à côté : `auth.otp.errors`, servies aux cinq
   * parcours d'auth depuis D97. *Une source de vérité que l'on n'importe pas
   * est un commentaire* (D110) — `lib/fenetre-sudo.ts` dit maintenant laquelle.
   */
  const confirmerLeCode = useCallback(async () => {
    setOccupe(true);
    setMessage(null);
    try {
      await verifierLeCodeSudo(code);
      setRefus(null);
      setCodeAttendu(false);
      setOccupe(false);
      /**
       * ⛔ **LA PORTE NE MÈNE PAS TOUJOURS AU MÊME ENDROIT.** Elle s'ouvrait
       * pour un seul geste — ouvrir le tableau de bord — et R77.9 lui en donne
       * un second : enregistrer un compte bancaire. *Une porte qui suppose
       * d'où l'on vient envoie tout le monde au même endroit.*
       */
      if (jetonEnAttente !== null) {
        const jeton = jetonEnAttente;
        setJetonEnAttente(null);
        setOccupe(true);
        try {
          await enregistrerLeCompteBancaire(jeton);
          setMessage(t('rib.enregistre'));
          await relire();
        } catch {
          setMessage(t('rib.refus'));
        } finally {
          setOccupe(false);
        }
        return;
      }
      await ouvrirLeTableauDeBord();
    } catch (erreur) {
      const refusDuServeur = erreur instanceof ApiError ? erreur.code : null;
      setRefus(refusDuServeur);
      setMessage(ta(cleDuRefus(refusDuServeur, !(erreur instanceof ApiError))));
      // Un code annulé ou expiré ne redeviendra jamais bon : on vide la
      // saisie pour que le membre ne croie pas qu'il suffit de la corriger.
      if (proposerUnNouveauCode(refusDuServeur)) setCode('');
      // Sans session, aucun code ne servira : la saisie se referme.
      if (estSansIssue(refusDuServeur)) setCodeAttendu(false);
      setOccupe(false);
    }
  }, [code, jetonEnAttente, ouvrirLeTableauDeBord, relire, t, ta]);

  /**
   * Redemander un code.
   *
   * **Sans ce geste, un code expiré était un cul-de-sac** : la saisie restait
   * ouverte, le bouton restait actif, et aucun code valable ne pouvait plus
   * arriver. *Une porte qui ne mène plus nulle part doit offrir celle qui
   * mène quelque part* (D103).
   */
  const redemanderUnCode = useCallback(async () => {
    if (occupe) return;
    setOccupe(true);
    setMessage(null);
    try {
      await demanderLeCodeSudo();
      setCode('');
      setRefus(null);
      setMessage(ta('sudo.renvoye'));
    } catch (erreur) {
      const refusDuServeur = erreur instanceof ApiError ? erreur.code : null;
      setRefus(refusDuServeur);
      setMessage(ta(cleDuRefus(refusDuServeur, !(erreur instanceof ApiError))));
    } finally {
      setOccupe(false);
    }
  }, [occupe, t, ta]);

  if (etat === null && !echec) {
    return (
      <ThemedView style={styles.ecran}>
        <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
          {/* **LE MÊME EN-TÊTE PENDANT L'ATTENTE (D207).** L'écran chargé
              porte son titre ; ne pas le porter ici le ferait APPARAÎTRE à la
              fin du chargement, c'est-à-dire bouger la page sous l'œil. */}
          <EnTeteDePage retour={t('retour')} titre={t('titre')} />
          <View style={styles.attente}>
            <ActivityIndicator />
            <ThemedText type="small">{t('chargement')}</ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  /**
   * **Un échec de lecture n'est PAS un état du compte.** Il ne traverse donc pas
   * `apparenceDeVersement` : on ne peint rien, on ne propose aucun geste, on
   * offre de réessayer. *Afficher le premier des cinq états faute de réponse
   * serait affirmer quelque chose que le serveur n'a pas dit.*
   */
  const cle = echec ? 'inconnu' : cleDeLEtat(etat?.statut);
  const apparence = echec ? apparenceDeVersement(null) : apparenceDeVersement(etat?.statut);
  const habillage = habillageDuTon(apparence.ton, sombre);
  const exigences = echec ? 0 : nombreDExigences(etat?.exigences ?? {});
  const ouvre = GESTES_QUI_OUVRENT.includes(apparence.geste);
  const actif = !echec && etat?.statut === 'ACTIF';
  /**
   * **Le segment du milieu, et seulement quand il a un sens.** Un compte qui
   * n'est pas encore actif ne verse rien : annoncer son calendrier répondrait à
   * une question que personne ne pose. Et un calendrier illisible rend `null` :
   * l'écran ne dit alors **rien**, plutôt que de supposer le rythme le plus
   * fréquent (D325 1C, D326 1E).
   */
  const calendrier = actif ? lireLeCalendrier(etat?.calendrier) : null;
  /**
   * **R43.1 / D333 — L'ÉCRAN NOMME ENFIN LE COMPTE DONT IL PARLE.**
   *
   * Il disait « ton compte est vérifié » sans jamais dire LEQUEL. Les quatre
   * faits étaient en base depuis R41.13 ③ et servis par `GET /me/wallet` —
   * c'est-à-dire par un autre service, pour un autre écran. *Un fait servi
   * quelque part n'est pas un fait servi ici.*
   *
   * Il est lu SANS condition d'état, contrairement au calendrier : un compte
   * refusé ou en vérification est justement celui qu'il faut nommer. Et un
   * serveur plus ancien ne sert pas le champ : la lecture rend `null`, le bloc
   * disparaît, l'écran ne ment pas.
   */
  const compte = lireLeCompteBancaire(etat?.banque);

  /* ══ R77 — ce que l'écran tire du portefeuille ═══════════════════════════
   * Toutes les règles vivent dans `lib/versements/` (pures, sous fiche) : ici
   * on les APPELLE, on ne les refait pas. *Une règle qu'on veut tester sort de
   * l'écran* (A223) — et celle de la synthèse porte un piège (ne pas compter
   * `blocked` deux fois) qu'une fiche épingle.
   */
  const etiquette = intlTagFor(locale);
  const lignes: LigneServie[] = (bilan?.carrier.items ?? []) as LigneServie[];
  const synthese = bilan === null ? null : synthetiser(bilan.carrier);
  const actifs = versementsActifs(lignes);
  const enMediation = versementsEnMediation(lignes);
  const groupes = historiqueParMois(lignes);
  const dernier = dernierVirementJoue(lignes);
  const prochaine = prochaineMiseADisposition(lignes);
  const grille = construireLeMois(moisAffiche, lignes);
  const lignesDuJour = jourChoisi === null
    ? []
    : grille.semaines.flat().find((j) => j.cle === jourChoisi)?.lignes ?? [];

  /** Une date ISO, écrite dans la langue du lecteur. `null` reste `null`. */
  const enDate = (iso: string | null): string | null => {
    if (iso === null) return null;
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return null;
    return d.toLocaleDateString(etiquette, { day: 'numeric', month: 'long' });
  };

  /** Les mots d'une étape : date prévue, date faite, ou rien d'inventé. */
  const quandDeLEtape = (iso: string | null, estUnePrevision: boolean): string => {
    const texte = enDate(iso);
    if (texte === null) return t('etapes.sansDate');
    return estUnePrevision ? t('etapes.prevue', { date: texte }) : t('etapes.le', { date: texte });
  };

  /**
   * ⛔ **R77.8 — L'ÉTAT DEVIENT UN BADGE DANS L'EN-TÊTE.**
   *
   * La spécification le demandait (§2) : *« badge d'état du compte Voyageur
   * compact à droite, avec icône et libellé »*. Mon premier écran en faisait
   * un pavé de quatre lignes, qui repoussait le montant sous la ligne de
   * flottaison — refusé en recette, et à raison.
   *
   * ⚠️ **Une action requise ne vit PAS que dans le badge** : la carte d'état
   * reste affichée dès qu'un geste est attendu (`!actif`). *Un badge résume ;
   * il ne remplace pas une consigne.*
   */
  const badge = (
    <PastilleDEtat ton={apparence.ton} libelle={t(`badge.${cle}`)} sombre={sombre} />
  );

  /**
   * ⛔ **R77.33 — CE QUI NOMME UNE RANGÉE DÉPEND DE LA QUESTION POSÉE.**
   *
   * Dans « Virements en cours », on cherche **quelle livraison** : le titre est
   * le corridor, la date en second. Dans l'historique, on cherche **quand** :
   * le titre est la date, le compte en second.
   *
   * *Une même donnée ne se hiérarchise pas pareil selon la question* — et
   * c'est l'écran qui sait laquelle, pas le composant qui dessine.
   */
  /**
   * ⛔ **LE TOTAL DE CE QUI EST LISTÉ, PAS UN SOUS-TOTAL MÉTIER.**
   *
   * `synthese.aRecevoirCents` est une RÈGLE (`upcoming + pending`, jamais
   * `blocked` qui en est un sous-ensemble) et elle vit dans un module pur,
   * sous fiche. Celui-ci ne la refait pas : il additionne **les montants des
   * rangées affichées**, bloquées comprises. *Un en-tête de rubrique répond de
   * ce qu'il contient, pas d'une règle qu'il n'applique pas* — et les deux
   * chiffres peuvent légitimement différer, l'un disant « à recevoir »,
   * l'autre « en cours ».
   *
   * Les `null` ne comptent pas pour zéro : ils ne comptent pas (D328).
   */
  const totalDesActifs = actifs.reduce((somme, l) => somme + (l.amountCents ?? 0), 0);
  const devise = bilan?.carrier.currencyCode ?? 'EUR';

  const motsDUneLigne = (ligne: LigneServie, contexte: 'actif' | 'histoire') => {
    // Le SENS de `date` dépend de l'état (contrat A83) : une date future est
    // annoncée comme prévue, jamais comme faite.
    const quand = enDate(ligne.date);
    const phraseDeDate =
      quand === null
        ? null
        : ligne.state === 'UPCOMING'
          ? t('etapes.prevue', { date: quand })
          : t('etapes.le', { date: quand });
    /**
     * ⛔ **LE CORRIDOR A DÉJÀ SON FORMATEUR, ET UNE GARDE LE DIT.**
     *
     * J'avais ajouté une clé `suivi.corridor` avec sa flèche. `D131 ②` a rougi
     * : *tout écran qui rend un corridor est classé* — surface de texte (et il
     * passe alors par `libelleDuCorridor`) ou exception nommée. *La question
     * n'est pas « comment la faire » mais « où est-elle déjà faite ».*
     *
     * ⚠️ **Le contrat du portefeuille ne sert QUE les villes** — pas de code
     * pays. `libelleDuCorridor` l'accepte et n'écrit alors que les villes :
     * *on ne nomme pas un pays qu'on n'a pas.*
     */
    const corridor =
      ligne.corridor != null
        ? libelleDuCorridor(
            { ville: ligne.corridor.originCity },
            { ville: ligne.corridor.destinationCity }
          )
        : null;
    const destination =
      compte?.last4 != null ? t('suivi.destination', { last4: compte.last4 }) : null;
    return {
      etat: t(`etatsDuVirement.${ligne.state}`),
      etape: (cleDeLEtape: string) => t(`etapes.${cleDeLEtape}`),
      quand: quandDeLEtape,
      destination,
      arriveeEnBanque: t('suivi.arriveeEnBanque'),
      rangeeTitre:
        contexte === 'actif'
          ? (corridor ?? phraseDeDate ?? t(`etatsDuVirement.${ligne.state}`))
          : (phraseDeDate ?? t(`etatsDuVirement.${ligne.state}`)),
      rangeeSousTitre: contexte === 'actif' ? phraseDeDate : destination,
    };
  };
  // `attention` pour `MANUEL` — un arrêt, pas un rythme ; `neutre` sinon.
  const habillageDuCalendrier = habillageDuTon(
    calendrier?.avertissement === true ? 'attention' : 'neutre',
    sombre
  );

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <EnTeteDePage retour={t('retour')} titre={t('titre')} action={badge} />
          {/* ⛔ **LE SOUS-TITRE A QUITTÉ LE HAUT DE L'ÉCRAN.** Il disait « le
              compte sur lequel Yamba t'envoie l'argent » juste au-dessus d'une
              carte qui dit « À recevoir — ce que Yamba te doit ». *Deux lignes
              qui disent la même chose n'en disent pas plus : elles repoussent
              le chiffre vers le bas.* Il vit dans l'accordéon d'informations,
              avec la réponse longue. (Spécification §2 : limiter les textes
              visibles au strict nécessaire.) */}

          {/**
            * ⛔ **R77.7 — LE PAVÉ D'ÉTAT A DISPARU QUAND TOUT VA BIEN.**
            *
            * Vu à l'écran le 19/12 : deux cartes de quatre lignes occupaient le
            * premier écran — l'état (« Prêt à recevoir tes versements… ») et le
            * calendrier (« Quand Stripe envoie l'argent… ») —, et le montant
            * « À recevoir » n'apparaissait **qu'en troisième position, après
            * défilement**. Le premier critère d'acceptation de la refonte était
            * donc violé : *le Voyageur comprend où est son argent sans ouvrir
            * un accordéon* — il ne doit pas non plus avoir à faire défiler.
            *
            * **Un état qui n'appelle aucun geste n'a pas besoin d'un pavé.** Le
            * badge de l'en-tête le dit ; la carte ne reste que lorsqu'il y a
            * quelque chose à FAIRE (ou à comprendre : vérification, échec de
            * lecture). *La spécification le demandait mot pour mot — « éviter
            * les gros bandeaux de statut », « une action requise ne doit pas
            * être cachée » — et je l'avais ajouté AU LIEU de remplacer.*
            */}
          {!actif ? (
            <View style={[styles.carte, { backgroundColor: habillage.fond }]}>
              <ThemedText type="subtitle" style={{ color: habillage.encre }}>
                {t(`etats.${cle}.titre`)}
              </ThemedText>
              <ThemedText type="small" style={[styles.carteTexte, { color: habillage.encre }]}>
                {t(`etats.${cle}.texte`)}
              </ThemedText>
              {/* Le NOMBRE d'exigences, jamais leur nom : ce sont des
                  identifiants techniques de Stripe (D83). */}
              {exigences > 0 ? (
                <ThemedText type="smallBold" style={{ color: habillage.encre }}>
                  {t('exigences.compte', { nombre: exigences })}
                </ThemedText>
              ) : null}
            </View>
          ) : null}

          {/* ══ R77 — LA SYNTHÈSE, LUE SANS OUVRIR UN SEUL ACCORDÉON ══════
              *Le Voyageur comprend où est son argent sans ouvrir un accordéon*
              — c'est le premier critère d'acceptation de la refonte. */}
          {synthese !== null ? (
            <CarteDeSynthese
              synthese={synthese}
              etiquette={etiquette}
              mots={{
                aRecevoir: t('synthese.aRecevoir'),
                enCours: t('synthese.enCours'),
                aVenir: t('synthese.aVenir'),
                recusCeMois: t('synthese.recusCeMois'),
                explication: t('synthese.explication'),
                aide: t('synthese.aide'),
              }}
            />
          ) : null}

          {/* ⛔ **R77.17 — « REÇUS CE MOIS » N'A PLUS DE CARTE À LUI.**
              Les maquettes 02 et 03 ne lui en donnent pas : la première chose
              à l'écran y est **une barre et un nombre**. Le chiffre n'est pas
              perdu pour autant — il vit dans la bulle du ⓘ, avec « En cours »
              et « À venir ». *Une information rare n'est pas inutile : elle
              est mal placée.* */}

          {/* ⛔ **R77.17 — PLUS DE TITRE « SUIVI DES VIREMENTS ».**
              Les maquettes 02 et 03 posent **un conteneur bordé** et, dedans,
              une rangée par sujet : un virement actif y est une rangée comme
              l'historique ou le compte bancaire. *Un titre de section au-dessus
              d'une liste d'une ligne nomme un groupe qui n'existe pas* — et il
              rivalisait avec le titre de l'écran, deux centimètres plus haut.
              La phrase du vide, elle, reste : elle dit quelque chose. */}

          {/**
            * ⛔ **R77.23 — J'AVAIS PRIS LE CHÂSSIS DU TÉLÉPHONE POUR DE L'INTERFACE.**
            *
            * Les maquettes 02 et 03 sont des **mockups** : le rectangle arrondi
            * à bordure fine qui entoure tout est le **bord de l'appareil**, et
            * la preuve était dans l'image — *il englobe aussi l'en-tête « ‹ Mes
            * versements » et le badge « Vérifié »*, qui ne peuvent appartenir à
            * aucun conteneur de contenu.
            *
            * J'ai donc dessiné ce bord en vrai, puis passé deux tours à
            * corriger ce qu'il abîmait (filets soudés, puis gouttières), avant
            * que la recette tranche : *« supprime l'encadrement que t'as mis ».*
            *
            * > **Une maquette montre le produit ET son support. Reproduire le
            * > support, c'est livrer le cadre de la photo avec la photo.**
            *
            * Il ne reste donc que ce que les maquettes montrent vraiment : des
            * cartes indépendantes, qui se suivent avec un écart.
            */}
          {/**
            * ⛔ **R77.24 — « VIREMENT BANCAIRE » EST UN BLOC, MÊME VIDE.**
            *
            * *« met le bloc virement bancaire avec l'icône ; s'il n'y a pas de
            * virement le message sera en bas à la place de la date. »*
            *
            * Je rendais une **phrase grise**, et elle ne ressemblait à rien de
            * l'écran : pas d'icône, pas de titre, posée entre deux cartes.
            * *Un état vide n'est pas l'absence d'un bloc : c'est le bloc, qui
            * dit qu'il est vide.* La rubrique existe toujours — c'est une
            * rubrique de l'écran, pas une conséquence des données —, elle
            * garde son icône et son titre, et la phrase prend la place qu'aurait
            * occupée la date.
            *
            * Ni montant, ni pastille, ni chevron : *on n'offre pas d'ouvrir ce
            * qui ne contient rien*, et un « 0,00 € » affirmerait un virement
            * de zéro euro qui n'existe pas.
            */}
          {/**
            * ⛔ **R77.29 — LE TEXTE PASSE DERRIÈRE UN ⓘ.**
            *
            * *« Le texte dans virement bancaire, mets-le dans info-bulle. »*
            * Je l'avais mis dans le corps d'un accordéon : un paragraphe qui
            * s'ouvre à chaque fois qu'on touche la ligne, sur un écran dont la
            * recette reproche le trop-plein de texte depuis huit tours.
            *
            * Derrière le ⓘ, il se lit **quand on se pose la question** — et
            * c'est le même geste que la barre « À recevoir », donc le même
            * apprentissage. *Un deuxième geste pour une deuxième aide, ce
            * serait deux choses à apprendre pour une seule idée.*
            *
            * ⚠️ La carte redevient **statique** : son contenu est passé dans la
            * bulle, et *on n'offre pas d'ouvrir ce qui ne contient plus rien.*
            *
            * ⛔ **ET LE COMMENTAIRE EST ICI, PAS ENTRE DEUX ATTRIBUTS** : un
            * `/** *\/` dans une liste d'attributs JSX donne `TS1003`, et je
            * viens de le repayer — deuxième fois dans la même journée.
            */}
          {synthese !== null && actifs.length === 0 ? (
            <CarteDeSection
              statique
              icone="portefeuille"
              titre={t('suivi.virement')}
              sousTitre={t('suivi.vide')}
              aide={{
                libelle: t('calendrier.titre'),
                texte:
                  calendrier !== null ? (
                    <>
                      <ThemedText type="micro" themeColor="textSecondary">
                        {t(calendrier.cle, {
                          ...(calendrier.cleDuJour !== null ? { jour: t(calendrier.cleDuJour) } : {}),
                          ...(calendrier.quantieme !== null ? { quantieme: calendrier.quantieme } : {}),
                        })}
                      </ThemedText>
                      {calendrier.battement !== null ? (
                        <ThemedText type="micro" themeColor="textSecondary">
                          {t('calendrier.battement', { jours: calendrier.battement })}
                        </ThemedText>
                      ) : null}
                    </>
                  ) : (
                    <ThemedText type="micro" themeColor="textSecondary">{t('calendrier.titre')}</ThemedText>
                  ),
              }}
            />
          ) : null}

          {/**
            * ⛔ **R77.33 — UNE RUBRIQUE, PAS UNE CARTE PAR VIREMENT.**
            *
            * *« ça veut dire que j'aurai un bloc "Virement bancaire" à chaque
            * transaction ? est-ce une bonne façon de faire ? »* — non. À dix
            * livraisons, c'étaient **dix cartes au même titre**, et le titre ne
            * distinguait rien : la date et le montant faisaient tout le travail.
            *
            * > *La maquette ne montrait qu'UN virement actif. J'en avais
            * > reproduit la forme sans me demander ce qu'elle devient à dix.*
            *
            * Une rubrique, donc, comme l'historique — et chaque rangée se nomme
            * par ce qu'elle EST : la livraison dont elle vient.
            */}
          {actifs.length > 0 ? (
            <CarteDeSection
              deplieParDefaut
              icone="portefeuille"
              titre={t('suivi.virements', { nombre: actifs.length })}
              sousTitre={t('suivi.resume', { nombre: actifs.length })}
              valeur={formatMoneyFromCents(totalDesActifs, etiquette, devise)}>
              {actifs.map((ligne) => (
                <LigneDeVirement
                  key={ligne.bookingId}
                  ligne={ligne}
                  etiquette={etiquette}
                  sombre={sombre}
                  depliable
                  mots={motsDUneLigne(ligne, 'actif')}
                />
              ))}
            </CarteDeSection>
          ) : null}

          {/* ⛔ `HELD` a sa propre place : son montant est `null` par contrat,
              *rien n'est encore décidé*. Le ranger ailleurs promettrait une
              somme qui n'existe pas. */}
          {enMediation.length > 0 ? (
            <CarteDeSection
              statique
              icone="arbitrage"
              titre={t('suivi.mediation')}
              sousTitre={t('suivi.mediationTexte')}
            />
          ) : null}

          {/* ══ HISTORIQUE — groupé par mois civil UTC ═════════════════════ */}
          {synthese !== null ? (
            <CarteDeSection
              icone="horloge"
              titre={t('historique.titre')}
              sousTitre={
                dernier !== null && enDate(dernier.date) !== null
                  ? t('historique.resume', { date: enDate(dernier.date) as string })
                  : null
              }
              valeur={
                dernier !== null && dernier.amountCents !== null
                  ? formatMoneyFromCents(dernier.amountCents, etiquette, dernier.currencyCode)
                  : null
              }
              pastille={
                dernier !== null ? (
                  <PastilleDEtat
                    ton={tonDeLaLigne(dernier.state)}
                    libelle={t(`etatsDuVirement.${dernier.state}`)}
                    sombre={sombre}
                  />
                ) : null
              }>
              {groupes.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary">{t('historique.vide')}</ThemedText>
              ) : (
                groupes.map((groupe) => (
                  <View key={groupe.mois === '' ? 'sans-date' : groupe.mois} style={styles.moisDeLHistoire}>
                    {/* ⛔ **R77.25 — LE TOTAL DU MOIS N'EST PAS DANS LA
                        MAQUETTE.** « Décembre 2026 » y est seul, en petit, à
                        gauche. Je lui avais accolé « 220,00 € au total » :
                        utile en soi, *mais une addition que personne n'a
                        demandée s'ajoute à ce qu'il faut lire*, et l'écran
                        s'est fait refuser pour cela six fois. */}
                    <ThemedText type="micro" themeColor="textSecondary" style={styles.enTeteDuMois}>
                      {groupe.mois === ''
                        ? t('historique.sansDate')
                        : new Date(`${groupe.mois}-01T00:00:00.000Z`).toLocaleDateString(etiquette, {
                            month: 'long', year: 'numeric', timeZone: 'UTC',
                          })}
                    </ThemedText>
                    {/* ⛔ R77.16 — `rang="enfant"` : une RANGÉE, pas une
                        carte. Rendre ici la même carte qu'au premier rang
                        imbriquait une section dans une section, et l'œil
                        lisait un niveau d'arborescence qui n'existe pas. */}
                    {groupe.lignes.map((ligne) => (
                      <LigneDeVirement
                        key={ligne.bookingId}
                        ligne={ligne}
                        etiquette={etiquette}
                        sombre={sombre}
                        mots={motsDUneLigne(ligne, 'histoire')}
                      />
                    ))}
                  </View>
                ))
              )}
            </CarteDeSection>
          ) : null}

          {/* ══ CALENDRIER — navigable, et il n'invente aucune date ════════
              Le résumé dit « prochaine MISE À DISPOSITION », pas « prochaine
              arrivée » : le serveur sert `payoutDueAt` (R30.1). */}
          {synthese !== null && !LE_CALENDRIER_ATTEND_UNE_AUTRE_VERSION ? (
            <CarteDeSection
              icone="calendrier"
              titre={t('calendrierDesVirements.titre')}
              sousTitre={
                prochaine !== null && enDate(prochaine) !== null
                  ? t('calendrierDesVirements.resume', { date: enDate(prochaine) as string })
                  : t('calendrierDesVirements.resumeSansDate')
              }>
              {/* ⛔ **R77.26 — LE RYTHME A DÉMÉNAGÉ, ET IL N'A QU'UN DOMICILE.**
                  Il vivait ici depuis R77.7 ; il répond désormais à la question
                  posée par « aucun virement en cours » — *« alors quand ? »* —
                  et vit dans l'accordéon « Virement bancaire ».

                  Le laisser ici AUSSI ne se verrait pas aujourd'hui (le
                  calendrier est masqué) et se verrait le jour où il revient :
                  *une duplication qu'un drapeau cache n'est pas évitée, elle
                  est différée.* */}
              <GrilleDuCalendrier
                mois={grille}
                jourChoisi={jourChoisi}
                sombre={sombre}
                onJour={setJourChoisi}
                onMois={(pas) => { setMoisAffiche((m) => moisVoisin(m, pas)); setJourChoisi(null); }}
                mots={{
                  titreDuMois: new Date(`${grille.cle}-01T00:00:00.000Z`).toLocaleDateString(etiquette, {
                    month: 'long', year: 'numeric', timeZone: 'UTC',
                  }),
                  jour: (c) => t(`calendrierDesVirements.jours.${c}`),
                  moisPrecedent: t('calendrierDesVirements.moisPrecedent'),
                  moisSuivant: t('calendrierDesVirements.moisSuivant'),
                  nomDuJour: (quantieme, nombre) => `${quantieme} — ${t('suivi.resume', { nombre })}`,
                  legende: (ton) => t(`legende.${ton}`),
                }}
              />

              {jourChoisi === null ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('calendrierDesVirements.aucunJourChoisi')}
                </ThemedText>
              ) : lignesDuJour.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('calendrierDesVirements.jourVide')}
                </ThemedText>
              ) : (
                lignesDuJour.map((ligne) => (
                  <LigneDeVirement
                    key={ligne.bookingId}
                    ligne={ligne}
                    etiquette={etiquette}
                    sombre={sombre}
                    mots={motsDUneLigne(ligne, 'histoire')}
                  />
                ))
              )}
            </CarteDeSection>
          ) : null}

          {/* ══ MON COMPTE BANCAIRE ══════════════════════════════════════
              *Yamba n'a jamais eu l'IBAN* : le serveur ne sert que `last4`, et
              on ne reconstitue rien à partir de lui.

              ⛔ **R77.8 — CETTE SECTION ÉTAIT UN ACCORDÉON DE SIX LIGNES.**
              État, dernier virement, date de changement, avertissement, lien
              « Modifier », puis un accordéon DE PLUS (« Pourquoi chez
              Stripe ? »). Les maquettes en font une carte statique de trois
              éléments, « Modifier » en haut à droite. *Le geste principal
              d'une carte ne se mérite pas au bout de quatre paragraphes.*
              Les deux textes d'explication sont descendus dans
              « Informations et sécurité », où la spécification les range. */}
          {compte !== null ? (
            <CarteDuCompteBancaire
              etat={compte.etat}
              sombre={sombre}
              occupe={occupe}
              modifiable={laSaisieDuRibEstPossible()}
              onModifierAction={() => setRibOuvert((v) => !v)}
              mots={{
                titre: t('compteBancaire.titre'),
                numero:
                  compte.last4 !== null
                    ? t('compteBancaire.masque', { last4: compte.last4 })
                    : t('compteBancaire.aucun'),
                modifier: ribOuvert ? t('compteBancaire.annuler') : t('compteBancaire.modifier'),
                etatTexte: tb(compte.etat),
                dernierVirement:
                  compte.dernierVirementLe !== null && enDate(compte.dernierVirementLe) !== null
                    ? tb('lastPayoutAt', { date: enDate(compte.dernierVirementLe) as string })
                    : null,
                changeLe:
                  compte.compteChangeLe !== null && enDate(compte.compteChangeLe) !== null
                    ? tb('changedAt', { date: enDate(compte.compteChangeLe) as string })
                    : null,
              }}
              repli={
                /**
                 * ⛔ **LE REPLI N'EST PAS RETIRÉ, IL EST DÉPASSÉ** (fiche de
                 * R62, mot pour mot). Sans module natif — Expo Go — ou sans
                 * clé publiable, la saisie dans Yamba **ne peut pas aboutir** :
                 * on le DIT, et on rouvre la porte du prestataire. *Un geste
                 * absent sans explication laisse croire à une panne.*
                 */
                laSaisieDuRibEstPossible() ? null : (
                  <View style={styles.repli}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('rib.indisponible')}
                    </ThemedText>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ disabled: occupe }}
                      disabled={occupe}
                      onPress={() => void ouvrirLeTableauDeBord()}
                      style={styles.lienDuRepli}>
                      <ThemedText type="linkPrimary">{t('compteBancaire.ouvrirChezStripe')}</ThemedText>
                    </Pressable>
                  </View>
                )
              }
            />
          ) : null}


          {/**
            * ⛔ **R77.9 — « MODIFIER » OUVRE LE FORMULAIRE DANS YAMBA.**
            *
            * Demandé trois fois par l'utilisateur, après deux refus argumentés
            * de ma part : *« l'utilisateur doit pouvoir modifier le rib
            * directement dans Yamba et non une redirection stripe »*. Sa
            * décision, donc, et elle est implémentée — **par la voie la plus
            * sûre qui existe** : le SDK natif de Stripe tokenise l'IBAN **sur
            * l'appareil**, et le serveur de Yamba ne reçoit qu'un jeton à usage
            * unique. *L'IBAN n'atteint jamais nos serveurs, n'est jamais
            * journalisé, n'est jamais stocké.*
            *
            * ⚠️ **Ce qui reste vrai et doit être écrit** : entre la frappe et
            * la tokenisation, l'IBAN vit dans l'état de l'application. C'est le
            * prix d'un champ dessiné par nous, et c'est pourquoi je l'avais
            * déconseillé — l'arbitrage est pris, il est tracé.
            *
            * Le formulaire est une **carte à lui**, sous celle du compte, comme
            * les maquettes 05 à 08 : la carte du compte reste lisible pendant
            * qu'on la modifie — *on ne remplace pas ce qu'on compare.*
            */}
          {ribOuvert && jetonEnAttente === null && laSaisieDuRibEstPossible() ? (
            <FormulaireDeRib
              occupe={occupe}
              onEnregistreAction={enregistrerLeRib}
              onFermerAction={() => setRibOuvert(false)}
              mots={{
                titre: t('rib.titre'),
                fermer: t('compteBancaire.annuler'),
                ongletManuel: t('rib.ongletManuel'),
                ongletPdf: t('rib.ongletPdf'),
                choisirPdf: t('rib.choisirPdf'),
                extraites: t('rib.extraites'),
                rienLu: t('rib.rienLu'),
                bicLu: (bic: string) => t('rib.bicLu', { bic }),
                retirerLeFichier: t('rib.retirerLeFichier'),
                /**
                 * ⛔ **UNE CLÉ CALCULÉE, DONC ÉPINGLÉE.** `rib.pdf${cle}` n'est
                 * visible ni de `tsc` (un gabarit se type toujours), ni du
                 * contrôle i18n (il compare FR et EN entre eux), ni du harnais
                 * (aucun rendu) — c'est l'angle mort de D83, et une clé absente
                 * ferait lire le CHEMIN de la clé au membre. Les quatre sont
                 * donc écrites en toutes lettres ici.
                 */
                refusDuPdf: (cle) =>
                  ({
                    type: t('rib.pdfType'),
                    taille: t('rib.pdfTaille'),
                    lecture: t('rib.pdfLecture'),
                    indisponible: t('rib.pdfIndisponible'),
                  })[cle],
                titulaire: t('rib.titulaire'),
                titulairePlaceholder: t('rib.titulairePlaceholder'),
                iban: t('rib.iban'),
                ibanPlaceholder: t('rib.ibanPlaceholder'),
                continuer: t('rib.continuer'),
                /**
                 * ⛔ **UNE CLÉ CALCULÉE DE PLUS, DONC ÉCRITE EN TOUTES
                 * LETTRES.** `rib.iban${Motif}` serait invisible de `tsc`, du
                 * contrôle i18n et du harnais — l'angle mort de D83. Les
                 * quatre motifs sont donc nommés ici, et le défaut rendrait
                 * la phrase générale plutôt qu'un chemin de clé.
                 */
                refusDeLIban: (refus, saisi) => {
                  if (refus === 'vide') return t('rib.ibanVide');
                  if (refus === 'forme') return t('rib.ibanForme');
                  if (refus === 'cle') return t('rib.ibanCle');
                  const pays = paysDeLIban(saisi);
                  const attendue = pays === null ? null : longueurAttendueDeLIban(pays);
                  // *On ne reproche pas une longueur qu'on ne connaît pas.*
                  if (pays === null || attendue === null) return t('rib.ibanInvalide');
                  return t('rib.ibanLongueur', {
                    pays,
                    attendue,
                    saisie: normaliserLIban(saisi).length,
                  });
                },
                titulaireManquant: t('rib.titulaireManquant'),
              }}
            />
          ) : null}

          {/**
            * ⛔ **R78.2 — LA CONFIRMATION REMPLACE LE FORMULAIRE, DANS SA
            * CARTE** (maquette 08). Elle s'affichait jusqu'ici dans un bloc
            * générique plus bas : *une confirmation qu'il faut aller chercher
            * se lit comme un écran qui ne répond pas* — D200 l'avait déjà dit,
            * et R77.17 l'avait repayé.
            *
            * ⚠️ **Elle n'apparaît que pour le geste du RIB** (`jetonEnAttente`).
            * La même fenêtre sudo sert aussi l'ouverture du tableau de bord ;
            * ce geste-là garde le bloc générique, qui vit près de son bouton.
            * *Une porte s'ouvre à côté de ce qu'elle protège.*
            */}
          {codeAttendu && jetonEnAttente !== null ? (
            <ConfirmationDuRib
              code={code}
              occupe={occupe}
              sombre={sombre}
              onCodeAction={setCode}
              onValiderAction={() => void confirmerLeCode()}
              onRenvoyerAction={() => void redemanderUnCode()}
              onRevenirAction={() => {
                // ⛔ Le jeton est abandonné : à usage unique et de courte vie,
                // le garder « au cas où » ne rendrait service à personne.
                setJetonEnAttente(null);
                setCodeAttendu(false);
                setCode('');
                setRefus(null);
              }}
              mots={{
                titre: t('rib.confirmerTitre'),
                revenir: t('rib.revenirAuFormulaire'),
                aide: ta('sudo.aide'),
                nomDesCases: ta('otp.enterCode'),
                valider: ta('otp.verify'),
                renvoyer: proposerUnNouveauCode(refus) ? ta('sudo.renvoyer') : null,
              }}
            />
          ) : null}

          {/**
            * ⛔ **LA CONFIRMATION SE LIT LÀ OÙ LE GESTE A ÉTÉ FAIT.**
            *
            * Ce bloc vivait **tout en bas de l'écran**, sous le calendrier, le
            * compte bancaire et les informations : le membre validait son RIB,
            * et les six cases l'attendaient trois écrans plus loin, hors du
            * champ de vision. *Une confirmation qu'il faut aller chercher se
            * lit comme un écran qui ne répond pas* — c'est mot pour mot le
            * signalement qu'avait déjà produit D200 sur ce même bloc, et je
            * venais de le reproduire en déplaçant le geste sans déplacer sa
            * réponse. (Maquette 08 : la confirmation remplace le formulaire,
            * sous la carte du compte.)
            */}
          {/**
            * **D200 — LA PORTE SUDO DISAIT LE MAUVAIS MOT, et elle n'avait pas
            * de sortie.**
            *
            * Son titre était « Voir mon compte et mes virements » — la
            * DESTINATION, pas la demande — et son bouton disait
            * « Actualiser ». Rien n'annonçait qu'un code venait de partir par
            * e-mail, rien ne disait « Valider », et un code expiré n'avait
            * aucun moyen d'être remplacé. *Un formulaire qui ne nomme ni ce
            * qu'il attend ni ce qu'il fera du geste se lit comme un écran qui
            * ne répond pas* — c'est mot pour mot le signalement reçu : « je
            * saisis le code mais rien ne se passe ».
            *
            * Les mots du code viennent d'`auth.otp`, où les cinq parcours
            * d'auth les prennent déjà (D97). Seuls le titre et la raison sont
            * propres à cet écran : c'est ce qu'il a de particulier à dire.
            */}
          {codeAttendu && jetonEnAttente === null ? (
            <View style={styles.bloc}>
              <ThemedText type="subtitle">{ta('sudo.titre')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {ta('sudo.aide')}
              </ThemedText>
              <CodeInput
                value={code}
                onChangeAction={setCode}
                accessibilityLabel={ta('otp.enterCode')}
                palette={{
                  card: theme.backgroundElement,
                  border: theme.backgroundSelected,
                  digit: theme.text,
                }}
                autofill
                autoFocus
              />
              {/* Le geste ATTENDU porte le mot du geste, pas celui de la
                  destination. A209 : pas de bouton grisé sans raison lisible —
                  ici la raison est visible, il manque des chiffres. */}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: code.length < LONGUEUR_DU_CODE || occupe }}
                disabled={code.length < LONGUEUR_DU_CODE || occupe}
                onPress={() => void confirmerLeCode()}>
                <ThemedText type="linkPrimary">{ta('otp.verify')}</ThemedText>
              </Pressable>
              {/* La sortie, offerte dès qu'elle est la seule utile — un code
                  expiré ou annulé ne redeviendra jamais bon. */}
              {proposerUnNouveauCode(refus) ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={occupe}
                  onPress={() => void redemanderUnCode()}>
                  <ThemedText type="linkPrimary">{ta('sudo.renvoyer')}</ThemedText>
                </Pressable>
              ) : null}
            </View>
          ) : null}


          {/**
            * ⛔ **R78.6 — « INFORMATIONS ET SÉCURITÉ » EST TOUJOURS DERNIER.**
            *
            * Il l'était par accident : R77.23 a retiré le conteneur dont il
            * était le dernier enfant, et le formulaire de RIB — ajouté après —
            * s'est retrouvé **sous** lui. Ouvrir « Modifier » poussait donc la
            * saisie derrière un pavé d'explications.
            *
            * > *Une rubrique de fin de page est une rubrique de fin de page,
            * > quel que soit ce qui s'ouvre au-dessus.* Sa place ne dépend pas
            * > de l'état de l'écran : c'est ce qui la rend trouvable.
            */}
          {/* ══ INFORMATIONS ET SÉCURITÉ ═════════════════════════════════
              *Aucun paragraphe juridique permanent* : il répond à une question
              qu'on se pose une fois, pas à chaque visite. */}
          <CarteDeSection
            icone="bouclier"
            titre={t('infos.titre')}
            sousTitre={t('infos.resume')}>
            <ThemedText type="small" themeColor="textSecondary">{t('sousTitre')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{t('aQuoiCaSert')}</ThemedText>
            {/* ⛔ **R77.8 — CES DEUX TEXTES VIVAIENT DANS LA CARTE BANCAIRE**,
                dont l'un dans un accordéon imbriqué. La spécification range les
                réponses longues ici et demande qu'« aucun paragraphe juridique
                permanent » ne reste à l'écran. *On ne supprime pas une phrase
                vraie : on la range là où elle est attendue.* */}
            <ThemedText type="small" themeColor="textSecondary">
              {t('compteBancaire.pourquoiStripeTexte')}
            </ThemedText>
            {/**
              * ⛔ **R78.5 — LA PROMESSE DU DOCUMENT, DITE EN TOUTES LETTRES.**
              *
              * R78.4 a retiré « il reste sur ton téléphone » de la zone
              * d'import, où elle expliquait un bouton qui se suffisait. J'avais
              * répondu que `pourquoiStripeTexte` la couvrait — *« ton IBAN ne
              * passe jamais par les serveurs de Yamba »*, et le contenu d'un
              * relevé, c'est l'IBAN.
              *
              * **C'était une déduction, pas une phrase.** Un membre qui confie
              * un fichier se demande ce que devient le FICHIER, pas ce que
              * devient la donnée qu'il contient. *Une promesse qui se déduit
              * n'a pas été faite.*
              */}
            <ThemedText type="small" themeColor="textSecondary">
              {t('compteBancaire.leDocumentReste')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('compteBancaire.apresChangement')}
            </ThemedText>
          </CarteDeSection>

          {message !== null ? (
            <ThemedText type="small" style={styles.message} accessibilityRole="alert">
              {message}
            </ThemedText>
          ) : null}

          {ouvre ? (
            <BoutonPrincipal
              libelle={occupe ? t('ouverture.encours') : t(`gestes.${apparence.geste}`)}
              onPressAction={() => void ouvrirLeFormulaire()}
              enCours={occupe}
            />
          ) : null}

          {/* ⛔ **R77.7 — CE LIEN FAISAIT DOUBLON.** « Voir mon compte et mes
              virements » apparaissait ici, tout en bas, alors que la carte
              bancaire porte déjà « Modifier chez Stripe » — *deux portes vers
              le même geste, à deux écrans de distance l'une de l'autre.* */}
          {/* Réessayer n'est offert QUE sur un échec de lecture : ailleurs,
              l'état affiché est celui que le serveur a donné. */}
          {echec ? (
            <Pressable
              accessibilityRole="button"
              disabled={occupe}
              onPress={() => void relire()}
              style={styles.lien}>
              <ThemedText type="linkPrimary">{t('reessayer')}</ThemedText>
            </Pressable>
          ) : null}

          {/* ⛔ **R77.7 — LE PARAGRAPHE JURIDIQUE ÉTAIT AFFICHÉ DEUX FOIS.**
              Vu à l'écran : une fois dans l'accordéon « Informations », et une
              seconde ici, en pied. *Je l'avais déplacé sans retirer l'original* —
              et la spécification demandait précisément qu'aucun paragraphe
              juridique ne reste permanent. */}
          {/* Le pied des maquettes : *qui détient l'argent se dit, une fois,
              en bas.* */}
          <View style={styles.securise}>
            <Icone nom="cadenas" taille="petite" couleur={theme.textSecondary} />
            <ThemedText type="small" themeColor="textSecondary">{t('securise')}</ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

/**
 * ⛔ **R77.18 — LE CALENDRIER EST MASQUÉ, PAS SUPPRIMÉ.**
 *
 * *« supprime le calendrier »*, puis *« ou masque le calendrier »*, puis *« on
 * le fera dans une autre version »*. C'est donc un **report**, pas un abandon :
 * la règle (`mois-du-calendrier.ts`, UTC, six semaines, lundi d'abord), sa
 * grille, ses fiches et ses textes **restent entiers**. Seul le rendu s'arrête.
 *
 * > *On ne supprime pas un point, on le marque avec sa raison* — la règle du
 * > backlog de ce dépôt, appliquée au code : effacer trois cents lignes
 * > éprouvées pour les réécrire dans deux semaines est un travail payé deux
 * > fois, et la deuxième fois sans les fiches.
 *
 * Ce qui coûte, c'est **l'honnêteté du recensement** : les clés
 * `calendrierDesVirements.*` deviennent muettes, et la garde des textes les
 * exige **nommées avec leur raison** — c'est fait, et c'est ce qui empêche
 * d'oublier qu'elles attendent.
 */
const LE_CALENDRIER_ATTEND_UNE_AUTRE_VERSION = true;

export default function EcranDesVersements() {
  // D104 1A — la sortie se passe à la PORTE : un visiteur voit la porte, jamais
  // le contenu, donc jamais le bouton qui s'y trouve.
  return (
    <IdentityGate destination="parametres" onDismiss={() => revenir()}>
      <Contenu />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  /**
   * ⛔ **R77.20 — elle touchait le bord gauche.** Dans le conteneur, toutes les
   * rangées sont rentrées de `Spacing.three` ; cette phrase, non — elle se
   * lisait comme un texte tombé là. *Une rangée qui n'a pas la gouttière des
   * autres n'est pas une rangée, c'est une faute de mise en page.*
   */
  /** R77.12 — le repli du prestataire, DANS la carte du compte. */
  repli: { gap: Spacing.half, paddingTop: Spacing.one },
  lienDuRepli: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  securise: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.one, paddingTop: Spacing.three },
  /** R77.25 — l'étiquette d'un mois : petite, grise, seule à gauche. */
  enTeteDuMois: { paddingTop: Spacing.two, textTransform: 'capitalize' },
  ecran: { flex: 1 },
  zone: { flex: 1 },
  /**
   * D201 — le gabarit d'un écran poussé n'a qu'un domicile
   * (`lib/gabarit-de-page.ts`). ⛔ **Mais il ne dit rien de l'espace ENTRE les
   * blocs, et cet écran en a onze.**
   *
   * Vu à l'écran le 19/12 : « Historique », « Calendrier » et « Mon compte
   * bancaire » se touchaient presque — trois cartes lues comme un seul pavé.
   * *Un rythme absent n'est pas un rythme serré : c'est l'absence de groupes.*
   * La spécification chiffre l'attendu (§5) : « espaces entre sections ~10–15 px ».
   *
   * ⚠️ **Et le `gap` est posé ICI, pas dans `ContenuDePagePoussee`** : ce
   * gabarit sert **neuf écrans poussés**, et leur donner un rythme d'un coup
   * dépasse de loin ce lot. *Ne pas modifier ce qui n'a rien à voir avec la
   * refonte* — la consigne est écrite dans la demande. Dette nommée (R77.13).
   */
  /**
   * ⛔ **R77.34 — L'ÉCART ENTRE BLOCS EST CELUI DE LA CHARTE.**
   * `ESPACE_ENTRE_BLOCS` (24) est ce que `BlocDeReglages` pose entre deux
   * groupes, et ce que « Mes trajets » met entre ses sections. J'avais 8 :
   * *« franc : c'est lui qui dit "autre sujet" »* — à 8, tout se lisait comme
   * un seul sujet, et c'est ce que la recette a appelé « collé ».
   */
  contenu: { ...ContenuDePagePoussee, gap: ESPACE_ENTRE_BLOCS },
  attente: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  carte: {
    borderRadius: RAYON_DE_BLOC,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  carteTexte: { marginTop: 0 },
  message: { marginTop: Spacing.three },
  bloc: { marginTop: Spacing.four, gap: Spacing.two },
  /** R77.25 — dans l'historique, les lignes se suivent : le filet sépare. */
  moisDeLHistoire: { gap: 0 },
  /**
   * **Le CTA primaire du dépôt, RECOPIÉ de `trips/mine.tsx`** (mangue, rayon 12,
   * 48 pt, encre `#1A1A1A`, 15 px) plutôt que redessiné. Le premier jet peignait
   * le fond avec `theme.tint` et l'encre en blanc : illisible en thème sombre,
   * où `tint` devient un teal CLAIR (`#2DD4BF`). L'encre du mangue est fixe dans
   * les deux thèmes par construction — c'est pour cela qu'elle est littérale ici
   * et que ce n'est pas une couleur en dur « oubliée ».
   */
  // D178 lot 2b — la valeur était en dur ici ; elle est devenue
  // `Brand.encreSurMangue` quand un deuxième écran en a eu besoin.
  lien: { marginTop: Spacing.three, alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
});
