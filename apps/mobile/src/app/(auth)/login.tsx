/**
 * (auth)/login.tsx — la connexion : UNE adresse, QUATRE portes, zéro détour.
 * ===========================================================================
 * ── CE QUE CET ÉCRAN A CESSÉ DE FAIRE, ET POURQUOI ──────────────────────────
 * Il portait un bouton « Continuer » qui ouvrait une **modale de confirmation
 * d'adresse**, puis menait à l'écran mot de passe — **la même destination que
 * le bouton « Continuer avec e-mail et mot de passe » situé deux lignes plus
 * bas, lui sans modale.** Deux chemins, deux comportements, un seul écran au
 * bout : *un parcours qui propose deux fois la même porte fait douter de la
 * différence entre les deux.*
 *
 * « Continuer » et la modale sont donc SUPPRIMÉS. L'écran propose les quatre
 * portes nommément, et c'est tout.
 *
 * ── LE GARDE-FOU DE LA MODALE N'EST PAS PERDU, IL A DÉMÉNAGÉ ────────────────
 * La modale existait pour une raison réelle (D161 1B) : avec l'anti-énumération
 * (D158 1B), **une faute de frappe sur l'adresse produit un code qui n'arrive
 * jamais, en silence** — le membre attend sa boîte, puis conclut que Yamba est
 * cassé. La supprimer sans rien mettre à la place rendrait ce silence possible.
 *
 * La vérification passe donc à l'écran de SAISIE du code, qui affiche l'adresse
 * en évidence avec sa sortie : *on vérifie PENDANT l'attente au lieu d'avant
 * l'envoi* — même protection, un geste de moins. Pour le mot de passe, aucune
 * confirmation n'est nécessaire : le refus arrive en trois cents millisecondes
 * et l'adresse est à l'écran.
 *
 * ── LA HIÉRARCHIE SE JUSTIFIE, ELLE NE SE DEVINE PAS ───────────────────────
 * Le mot de passe est le bouton PLEIN, le code son alternative, et c'est une
 * mesure et non un goût : D161 0B a chiffré trois secondes pour un mot de passe
 * rempli par le gestionnaire contre une trentaine pour un code e-mail.
 *
 * Apple et Google viennent **après** un séparateur « ou », et le groupe e-mail
 * est volontairement SERRÉ : la loi de proximité dit l'appartenance mieux qu'un
 * ordre. *Placer le social au-dessus du champ ferait croire qu'il faut faire
 * les deux ; l'y coller ferait croire que l'adresse lui est nécessaire.*
 *
 * ── UN BOUTON DÉSACTIVÉ NE DIT PAS POURQUOI ────────────────────────────────
 * Les deux portes e-mail étaient GRISÉES tant que l'adresse n'était pas valide.
 * Elles sont désormais actives et **valident au geste** : message sous le champ
 * et focus dedans. *Un bouton éteint laisse chercher ; un message dit.*
 */import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInputInstance, Platform } from 'react-native';

import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTranslations } from 'use-intl';

import {
  AuthCta,
  AuthDivider,
  AuthError,
  AuthTextField,
  FieldLabel,
  MethodButton,
} from '@/components/auth/auth-kit';
import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthBrand, AuthRadius, useAuthPalette } from '@/components/auth/auth-theme';
import { Spacing } from '@/constants/theme';
import { FooterLine, Font } from '@/constants/typography';
import {
  consumeLoginPrefill,
  setLoginEmail,
  setPendingLoginCode,
  type LoginNotice,
} from '@/lib/auth-flow-state';
import { requestLoginCode } from '@/lib/api/auth.api'; // D161 1A
import { isValidEmail } from '@/lib/email';

import { estVivant, fournisseursDe, type FournisseurSocial } from '@/lib/connexions-sociales';
import { useConnexionSociale } from '@/hooks/use-connexion-sociale';
import { RequeteFacebook } from '@/components/auth/requete-facebook';
import { RequeteGoogle } from '@/components/auth/requete-google';
import { fermerLaParentheseAuth } from '@/lib/parenthese-auth';
import { useSession } from '@/lib/session-context';
import { LogoApple } from '@/components/ui/logo-apple';

/** Les logos, résolus à la compilation (Metro exige un `require` littéral). */
const LOGOS = {
  google: require('@/assets/images/google-g.svg'),
  facebook: require('@/assets/images/facebook-f.svg'),
} as const;

/**
 * L'icône d'un fournisseur. Apple ne s'embarque PAS en image : sa marque est servie par
 * son SF Symbol officiel (`apple.logo`), qu'Apple exige et qui suit la teinte du système.
 */
function LogoDuFournisseur({ fournisseur, couleur }: { fournisseur: FournisseurSocial; couleur: string }) {
  if (fournisseur === 'apple') return <LogoApple taille={LOGO_TAILLE} couleur={couleur} />;
  return <Image source={LOGOS[fournisseur]} style={styles.logo} />;
}

const LOGO_TAILLE = 18;

/** La plateforme, lue une fois ; `web` suit iOS (pas de Facebook). */
const PLATEFORME = Platform.OS === 'android' ? 'android' : 'ios';

export default function LoginScreen() {
  const t = useTranslations('auth');
  const palette = useAuthPalette();
  // Pas de consentement ici : à la CONNEXION, personne n'a coché les CGU. Un compte
  // neuf reviendra donc en `CONSENT_REQUIRED`, et on l'envoie s'inscrire plutôt que de
  // créer un compte sans consentement — ce que le serveur refuse de toute façon.
  const { adopterLesJetons } = useSession();
  const {
    etat: etatSocial,
    connecter,
    monterLaRequeteGoogle,
    recevoirLeDemandeurGoogle,
    monterLaRequeteFacebook,
    recevoirLeDemandeurFacebook,
  } = useConnexionSociale();

  // D144 lot 2 — CE QUE L'ON FAIT DE LA RÉPONSE DU SERVEUR.
  // `LOGGED_IN` : les jetons sont là, la session s'adopte et la parenthèse d'auth se
  // referme (D132) — exactement comme après un mot de passe, parce qu'une session ne
  // doit pas différer selon la porte d'entrée.
  // `CONSENT_REQUIRED` : compte NEUF sans CGU acceptées. Ce n'est pas une erreur, c'est
  // un état du produit — on envoie s'inscrire plutôt que de créer un compte sans
  // consentement, ce que le serveur refuse de toute façon.
  useEffect(() => {
    if (etatSocial.etat !== 'reponse') return;
    const { reponse } = etatSocial;
    if (reponse.status === 'CONSENT_REQUIRED') {
      router.push('/register');
      return;
    }
    if (!reponse.tokens) return;
    void adopterLesJetons(reponse.tokens).then(fermerLaParentheseAuth).catch(() => undefined);
  }, [adopterLesJetons, etatSocial]);

  const [email, setEmail] = useState('');
  /**
   * D161 1B — la confirmation porte l'INTENTION, pas un booléen : elle sert
   * l'étape mot de passe ET la demande de code, et l'écran doit savoir laquelle
   * il confirme. (`null` = fenêtre fermée.)
   */
  const [codePending, setCodePending] = useState(false);
  /** Le refus de l'adresse, sous le champ — jamais un bouton éteint sans raison. */
  const [erreurEmail, setErreurEmail] = useState<string | null>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const [notice, setNotice] = useState<LoginNotice | null>(null);

  // Un parcours voisin (OTP vérifié, mot de passe changé) ramène ici avec
  // l'e-mail et son bandeau — consommés une seule fois.
  useFocusEffect(
    useCallback(() => {
      const prefill = consumeLoginPrefill();
      if (prefill !== null) {
        setEmail(prefill.email);
        setNotice(prefill.notice);
      }
    }, [])
  );

  const normalized = email.trim().toLowerCase();
  const emailValid = isValidEmail(normalized);

  /**
   * « L'adresse est-elle utilisable ? » — et si non, **le champ le dit et reçoit le
   * focus**. Rend le verdict pour que l'appelant s'arrête, parce qu'une fonction qui
   * refuse doit le faire savoir à celui qui allait naviguer.
   */
  const adresseUtilisable = (): boolean => {
    if (normalized.length === 0) {
      setErreurEmail(t('common.errors.MISSING_EMAIL'));
      emailRef.current?.focus();
      return false;
    }
    if (!emailValid) {
      setErreurEmail(t('register.errors.INVALID_EMAIL'));
      emailRef.current?.focus();
      return false;
    }
    setErreurEmail(null);
    return true;
  };

  /** Porte 1 — le mot de passe, avec l'adresse déjà saisie (modifiable là-bas). */
  const ouvrirLeMotDePasse = () => {
    if (!adresseUtilisable()) return;
    setLoginEmail(normalized);
    // D161 0B — le chemin le plus COURT reste le défaut : trois secondes avec un
    // gestionnaire de mots de passe, contre une trentaine pour un code.
    router.push('/login-password');
  };

  /**
   * Porte 2 — le code par e-mail.
   *
   * On avance vers la saisie même si l'adresse n'a pas de compte : le serveur répond la
   * même chose dans les deux cas (D158 1B), et s'arrêter ici serait la fuite. C'est
   * l'écran de saisie qui affiche l'adresse et sa sortie — la confirmation d'adresse
   * n'a pas disparu, elle s'est déplacée là où elle ne coûte pas un geste.
   */
  const demanderUnCode = async () => {
    if (!adresseUtilisable()) return;
    if (codePending) return;
    setCodePending(true);
    try {
      const { expiresAt } = await requestLoginCode(normalized);
      setLoginEmail(normalized);
      setPendingLoginCode({ email: normalized, expiresAt, rememberMe: false });
      router.push('/login-code');
    } catch {
      // Le seul refus possible ici est le quota réseau (D158 1F) ; l'écran mot de passe
      // reste atteignable, et c'est ce qu'on propose plutôt qu'un message dans le vide.
      router.push('/login-password');
    } finally {
      setCodePending(false);
    }
  };

  return (
    <AuthScreen
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      dismissGlyph="close">
      {notice !== null && (
        <View style={[styles.notice, { borderColor: palette.teal }]}>
          <Text style={[styles.noticeText, { color: palette.teal }]}>
            {t(`login.notices.${notice}`)}
          </Text>
        </View>
      )}

      {/* Le LABEL est visible et le reste pendant la saisie — même composant,
          même clé et même texte que l'inscription (`login.emailLabel`), qui
          l'affichait déjà quand cet écran se contentait d'un placeholder. *Un
          placeholder disparaît au premier caractère : ce n'est pas un label,
          c'est un indice.* */}
      <FieldLabel>{t('login.emailLabel')}</FieldLabel>
      <AuthTextField
        ref={emailRef}
        placeholder={t('login.emailPlaceholder')}
        autoCapitalize="none"
        // **`username`, et PAS `email`.** Le lot 1 avait posé `emailAddress` :
        // c'est l'indice d'une ADRESSE à saisir (formulaire de contact), pas
        // celui de l'IDENTIFIANT d'un compte. Seul `username` fait **apparier**
        // l'adresse au mot de passe par le trousseau — donc fait marcher le
        // remplissage automatique ET la proposition d'enregistrement.
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        autoFocus
        returnKeyType="done"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          // Le message s'efface à la frappe : il a dit ce qu'il avait à dire.
          if (erreurEmail !== null) setErreurEmail(null);
        }}
        onSubmitEditing={ouvrirLeMotDePasse}
      />
      {erreurEmail !== null ? <AuthError message={erreurEmail} /> : null}

      {/* ── LE GROUPE E-MAIL — serré exprès ──────────────────────────────────
          Ces deux portes ont besoin du champ au-dessus ; Apple et Google non.
          La loi de proximité dit cette appartenance mieux qu'un ordre : on
          colle, puis on respire, puis on sépare par « ou ».
          Le mot de passe est le bouton PLEIN, et c'est une mesure : D161 0B a
          chiffré trois secondes contre une trentaine pour un code. */}
      <AuthCta label={t('login.methodPassword')} onPressAction={ouvrirLeMotDePasse} />

      <MethodButton
        icon={<Ionicons name="mail-outline" size={18} color={palette.title} />}
        label={codePending ? t('loginCode.sending') : t('loginCode.entry')}
        // Plus de `disabled` : la validation se fait au geste et PARLE.
        onPressAction={codePending ? undefined : () => void demanderUnCode()}
      />

      <AuthDivider label={t('common.or')} />
      {/* La liste vient de `lib/connexions-sociales.ts` : un seul domicile pour les deux
          écrans (D105). Facebook ne paraît plus sur iOS — règle 4.8 de l'App Store, et
          aucune route `/auth/facebook` côté serveur. Les boutons restent INERTES tant
          que le flux natif n'existe pas (lot à part) : la dette est nommée dans la
          règle, elle n'est plus dispersée dans les écrans. */}
      {/* Le hook de Google LÈVE à l'affichage sans identifiant : on ne le monte que
          s'il y en a un. Un garde placé sur le geste ne protège pas le montage. */}
      {monterLaRequeteGoogle ? <RequeteGoogle onPretAction={recevoirLeDemandeurGoogle} /> : null}
      {monterLaRequeteFacebook ? <RequeteFacebook onPretAction={recevoirLeDemandeurFacebook} /> : null}
      {fournisseursDe(PLATEFORME).map((fournisseur) => (
        <MethodButton
          key={fournisseur}
          icon={<LogoDuFournisseur fournisseur={fournisseur} couleur={palette.title} />}
          label={t(`social.${fournisseur}`)}
          // D144 lot 2 — un bouton n'est VIVANT que si les deux bouts existent : le
          // serveur sait traiter le jeton ET le client sait l'obtenir. Facebook n'a
          // pas de second bout ici, et son bouton reste donc sans geste — la dette
          // est nommée dans `lib/connexions-sociales.ts`, pas dispersée ici.
          onPressAction={estVivant(fournisseur) ? () => void connecter(fournisseur) : undefined}
        />
      ))}

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: palette.text }]}>{t('login.noAccount')}</Text>
        <Pressable onPress={() => router.push('/register')} hitSlop={Spacing.one}>
          <Text style={styles.footerLink}>{t('login.registerLink')}</Text>
        </Pressable>
      </View>

    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderWidth: 1,
    borderRadius: AuthRadius,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  noticeText: {
    fontSize: 14,
    fontFamily: Font.semibold,
  },
  logo: {
    width: 20,
    height: 20,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
  // Le gabarit du pied d'écran, partagé avec l'inscription et la bienvenue
  // (revue du 10/11) : les trois lignes offrent la même sortie, elles se
  // composent donc de la même façon. Le pourquoi est dans `FooterLine`.
  footerText: {
    ...FooterLine,
  },
  footerLink: {
    ...FooterLine,
    // La MANGUE suffit à désigner le lien ; la graisse le signalerait une
    // seconde fois.
    color: AuthBrand.mango,
  },
});
