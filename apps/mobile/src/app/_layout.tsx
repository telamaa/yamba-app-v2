// AVANT tout : Hermes sans `Intl.PluralRules`, les clés ICU plural cassent.
import '@/i18n/intl-polyfills';

import { useEffect, useRef, useState } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import { Animated, useColorScheme } from 'react-native';

import { useLinkingURL } from 'expo-linking';
import { useFonts } from 'expo-font';

import { AppSplash } from '@/components/app-splash';
import { BandeauDeMaintenance } from '@/components/bandeau-de-maintenance';
import { Brand } from '@/constants/theme';
import { FONT_ASSETS } from '@/constants/typography';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';

import { StatusBar } from 'expo-status-bar';
import { AppIntlProvider } from '@/i18n/provider';
import { PreferenceDeThemeProvider } from '@/lib/preference-de-theme-context'; // D147
import { ActiviteProvider } from '@/lib/activite-context';
import { VerrouProvider } from '@/lib/verrou-context'; // D154
import { EcranDeVerrou } from '@/components/verrou/ecran-de-verrou'; // D154
import { SessionProvider, useSession } from '@/lib/session-context';
import { handleStripeRedirect } from '@/lib/stripe-sheet';
import { isWelcomeDismissed } from '@/lib/welcome-state';

// Le splash tient AU MOINS ce temps-là avant de s'effacer en fondu : un
// PLANCHER de rythme (un amorçage éclair flashe comme un bug), jamais un
// plafond — un vrai chargement lent le dépasse naturellement.
const SPLASH_MIN_MS = 1500;
const SPLASH_FADE_MS = 350;

/**
 * D82 7A — le relais des redirections bancaires.
 *
 * Quand un moyen de paiement emmène le membre dehors (3-D Secure, Klarna, PayPal), c'est
 * une URL `yamba://…` qui réveille l'app. Sur iOS, le SDK Stripe ne la voit pas tout seul :
 * si personne ne la lui passe, l'authentification se termine dans le navigateur système et
 * la feuille attend pour rien. Sur Android, le SDK s'en charge — ce relais n'y fait rien de
 * mal, et l'app n'a pas à savoir sur quel système elle tourne.
 *
 * `useLinkingURL` (SDK 57 ; `useURL` est déprécié) rend l'URL de lancement ET les suivantes.
 * Le relais est muet par construction : dans Expo Go le module natif n'existe pas, et une
 * URL qui ne vient pas de Stripe n'est pas une erreur — c'est une URL qui ne nous concerne
 * pas (un lien de partage de trajet, par exemple).
 */
function StripeRedirectRelay() {
  const url = useLinkingURL();
  useEffect(() => {
    if (url) void handleStripeRedirect(url);
  }, [url]);
  return null;
}

// L'ouverture (lot bienvenue) : le splash JS prolonge le splash natif pendant
// l'amorçage de la session ; l'amorçage rend son verdict UNE fois — anonyme
// et pas encore passé → l'écran de bienvenue ; connecté ou déjà passé → les
// onglets. La redirection part sous le splash encore opaque : l'écran
// d'arrivée est déjà en place quand le fondu le révèle.
function LaunchGate() {
  const { status } = useSession();
  const decided = useRef(false);
  const shownAt = useRef(Date.now());
  const opacity = useRef(new Animated.Value(1)).current;
  const [splashGone, setSplashGone] = useState(false);

  useEffect(() => {
    // Les polices sont forcément prêtes ici : `RootLayout` ne monte pas cet
    // arbre avant (voir son amendement du 10/11). Ce garde-fou ne porte donc
    // que sur l'amorçage de la SESSION.
    if (status === 'loading' || decided.current) return;
    decided.current = true;
    if (status === 'anonymous' && !isWelcomeDismissed()) {
      router.replace('/welcome');
    }
    const remaining = Math.max(0, SPLASH_MIN_MS - (Date.now() - shownAt.current));
    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: SPLASH_FADE_MS,
        useNativeDriver: true,
      }).start(() => setSplashGone(true));
    }, remaining);
    return () => clearTimeout(timer);
  }, [status, opacity]);

  if (splashGone) return null;
  return (
    <Animated.View
      style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, opacity, zIndex: 10 }}
      pointerEvents={status === 'loading' ? 'auto' : 'none'}>
      <AppSplash />
    </Animated.View>
  );
}

// La pile racine : le groupe d'onglets, et la connexion par-dessus en modale
// (idiomatique iOS ; sur Android, une feuille pleine page). La session vit au
// niveau racine : les onglets, la porte d'identité et les badges la partagent.
export default function RootLayout() {
  // D95 — les cinq graisses de Plus Jakarta Sans. Une famille absente ne
  // JETTE pas : React Native retombe en silence sur la police système, d'où
  // la fiche qui confronte les noms aux fichiers.
  const [fontsReady] = useFonts(FONT_ASSETS);
  const colorScheme = useColorScheme();
  const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, primary: Brand.mango } };

  // RIEN ne se monte avant les polices — et c'est un AMENDEMENT du 10/11,
  // payé en recette sur les deux simulateurs (« textes toujours tronqués :
  // name, account… »).
  //
  // La première version ne retenait que l'AFFICHAGE du splash. Les écrans se
  // montaient donc dessous, MESURAIENT leurs textes avec la police encore
  // système — SF Pro, plus étroite — puis se redessinaient en Plus Jakarta
  // quand les fichiers arrivaient. React Native ne re-mesure pas un texte
  // dont seule la police a changé : la boîte gardait la largeur de l'ANCIENNE
  // et le dernier glyphe sortait du cadre. « Password » rendait « Passworc »,
  // « Create an account » rendait « Create an accour ». Seules les chaînes
  // dont l'écart franchissait un pixel étaient touchées, ce qui donnait au
  // défaut une allure capricieuse — et masquait sa cause.
  //
  // Un écran qui ne se monte pas ne mesure rien. C'est la seule garantie
  // solide : tout le reste revient à espérer que la mesure arrive après le
  // chargement.
  if (!fontsReady) return <AppSplash />;

  return (
    /* D103 1A — le dépôt n'avait AUCUN `SafeAreaProvider`, alors que vingt-cinq
       fichiers consomment `react-native-safe-area-context`. Sans fournisseur,
       chaque `SafeAreaView` s'en remet à la mesure de sa propre vue native —
       qui rend ZÉRO au premier rendu à l'intérieur d'une pile présentée en
       `transparentModal`, ce qu'est tout l'éditeur de recherche ci-dessous.
       D'où le titre du calendrier posé SUR l'horloge et la Dynamic Island,
       capture du 15/11, pendant que l'écran VILLE — au code identique, même
       `edges`, mêmes marges — passait.

       `initialMetrics` est ce qui rend la mesure SYNCHRONE dès le premier
       rendu : sans lui, le fournisseur lui-même commence à zéro et corrige
       au rendu suivant, ce qui donne un saut visible plutôt qu'un
       chevauchement permanent. Les deux vont ensemble. */
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
    <AppIntlProvider>
      {/* D147 — AUTOUR de la session, et pas dedans : c'est `SessionProvider` qui
          appelle son setter quand il apprend la preference du compte, donc le
          contexte doit exister avant lui. Meme raison et meme ordre que
          `AppIntlProvider` juste au-dessus pour la langue. */}
      <PreferenceDeThemeProvider>
      {/* D154 — AU-DESSUS de la session, et pour la même raison que le thème
          (D147) : c'est `signOut` qui appelle notre désarmement, donc notre
          contexte doit exister avant lui. L'écran de verrou, lui, est rendu
          bien plus bas et lit les deux sans difficulté. */}
      <VerrouProvider>
      <SessionProvider>
        {/* D114 — UNE lecture de l'activité pour tout le monde. Il est DANS
            la session (il en dépend) et AUTOUR de la pile (la barre
            d'onglets, l'onglet Messages et le carrefour la partagent). */}
        <ActiviteProvider>
        <ThemeProvider value={theme}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
            {/* Toute l'auth (connexion, inscription, codes, mot de passe
                oublié) vit dans UNE feuille modale avec sa pile interne :
                les étapes se poussent dedans, la fermer rend l'app. */}
            <Stack.Screen name="(auth)" options={{ presentation: 'modal' }} />
            {/* La fiche trajet se pousse PAR-DESSUS les onglets (pas dedans) :
                le retour ramène aux résultats, la barre reste celle du groupe. */}
            <Stack.Screen name="trip/[id]" />
            {/* L'éditeur de recherche (feuille « Modifier la recherche » +
                ses pages ville/date) : UNE pile par-dessus les résultats,
                en modale TRANSPARENTE — la feuille laisse voir la liste
                dessous, ses étapes suivantes sont des pages pleines. */}
            <Stack.Screen
              name="search"
              options={{ presentation: 'transparentModal', animation: 'none' }}
            />
            {/* Le parcours de RÉSERVATION : sept étapes poussées l'une après
                l'autre, par-dessus l'app. On le termine ou on le quitte — ce
                n'est pas une destination où l'on navigue. */}
            <Stack.Screen name="booking" />
            {/* « Mes trajets » : une DESTINATION, pas un tunnel — on y revient
                entre deux voyages. Poussée par-dessus les onglets. */}
            <Stack.Screen name="trips/mine" />
            {/* « Mes envois » : la porte qui manquait au suivi (D112). Le
                PLURIEL n'est pas un caprice — `shipment/mine` serait capté
                par `shipment/[id]` avec id = « mine ». */}
            <Stack.Screen name="shipments/mine" />
            {/* Les DEMANDES REÇUES et la demande elle-même (D113). Même
                convention : pluriel pour la liste, singulier pour la fiche. */}
            <Stack.Screen name="deals/mine" />
            {/* `deal` est une PILE depuis D115 : la demande, puis l'inspection
                poussée par-dessus — le retour retombe sur la demande. */}
            <Stack.Screen name="deal" />
            {/* La PUBLICATION d'un trajet : sept écrans poussés, le pendant
                Voyageur du tunnel de réservation. Son seuil est l'onglet
                « + » ; ici vit la pile qui se pousse par-dessus les onglets. */}
            <Stack.Screen name="publish-trip" />
            {/* D274 — LE PARCOURS « DEVENIR VOYAGEUR » : deux écrans poussés,
                plus celui du choix d'adresse. Déclaré ici comme les huit
                au-dessus, et pour la même raison : une route absente de cette
                liste n'hérite d'aucune option de la pile, et Metro ne le dit
                qu'en avertissement — que personne ne lit. *Un écran neuf se
                termine dans le fichier qui énumère les routes.* */}
            <Stack.Screen name="devenir-voyageur" />
            {/* Le SUIVI d'un envoi : une destination, pas un tunnel. On y
                revient pendant des jours — d'où sa pile à part de `booking`,
                dont le retour retomberait sur une étape de paiement. */}
            <Stack.Screen name="shipment" />
            {/* D149 — LES PARAMETRES REMPLACENT « profile » ET « settings ».
                Les deux declarations sont parties AVEC leurs fichiers : une
                `Stack.Screen` qui nomme une route absente ne casse rien et ne
                dit rien — Metro la signale en avertissement, et personne ne lit
                un avertissement. Surtout, la route NEUVE n'etait pas declaree :
                elle n'heritait donc d'aucune des options de cette pile. *Un
                renommage se termine dans le fichier qui enumere les routes.* */}
            <Stack.Screen name="parametres" />
            {/* D156 — déclarée ICI, parce qu'une route absente de cette liste
                n'hérite d'aucune option de la pile et que Metro ne le dit qu'en
                avertissement (la leçon de D149 : *un renommage se termine dans le
                fichier qui énumère les routes*). */}
            <Stack.Screen name="securite" />
            {/* D178 lot 2b — déclarée ICI pour la même raison que les deux
                au-dessus : une route absente de cette liste n'hérite d'aucune
                option de la pile, et Metro ne le dit qu'en avertissement. */}
            <Stack.Screen name="profil" />
            {/* D179 lot 3a — même raison : une route absente de cette liste
                n'hérite d'aucune option de la pile. */}
            <Stack.Screen name="bilan" />
            {/* D245 — la liste des membres bloqués, poussée depuis les
                réglages. Déclarée ici comme les cinq au-dessus : une route
                absente de cette liste n'hérite d'aucune option de la pile, et
                `routes-declarees.spec.ts` balaie désormais les deux sens — ce
                qui vient de l'attraper avant toute mise en route. */}
            <Stack.Screen name="membres-bloques" />
            {/* D179 lot 3b — « Aide » et les documents légaux, natifs : la
                consigne du dépôt interdit la WebView et le renvoi au site. */}
            <Stack.Screen name="aide" />
            <Stack.Screen name="legal/[document]" />
            {/* D197 — la CRÉATION d'une alerte : le formulaire poussé, et ses
                deux pages de ville poussées dedans. Déclarée ici pour la même
                raison que les quatre au-dessus : une route absente de cette
                liste n'hérite d'aucune option de la pile. */}
            <Stack.Screen name="alerte" />
            {/* **D197 — LES CINQ ROUTES QUE LA MÊME LEÇON AVAIT MANQUÉES.**

                D149 a nommé le défaut, D156, D178 et D179 l'ont repayé chacun
                pour sa route — et pendant ce temps CINQ écrans poussés étaient
                absents de cette liste. La fiche de D149 ne pinait que
                `parametres` : *« cherche ton jumeau » contient un singulier
                tacite* (A224 lot 4) — il ne fallait pas chercher LA route
                oubliée, il fallait les COMPTER. `routes-declarees.spec.ts`
                balaie désormais les deux sens, donc une sixième ne passera pas.

                Aucune n'a d'option propre : ce qu'elles gagnent n'est pas un
                comportement, c'est de cesser de dépendre d'un avertissement de
                Metro que personne ne lit. */}
            <Stack.Screen name="notifications" />
            <Stack.Screen name="versements" />
            <Stack.Screen name="suppression-de-compte" />
            {/* R24.5 / D279 — « Mes données ». Déclarée ICI pour la même raison
                que les autres : *une route absente de cette liste n'hérite
                d'aucune option de pile*, et le renommage de D276 l'avait déjà
                rappelé. Elle est voisine de la suppression de compte dans ce
                fichier comme elle l'est dans Paramètres : **les deux droits
                RGPD se tiennent côte à côte**, et l'app n'en offrait qu'un. */}
            <Stack.Screen name="mes-donnees" />
            {/* La conversation d'un deal (un dossier AVEC `_layout.tsx` : il se
                nomme par son dossier), et la fiche publique d'un membre (un
                dossier SANS `index.tsx` ni `_layout.tsx` : expo-router le nomme
                par son enfant, `user/[slug]`, et `name="user"` le fait
                avertir). */}
            <Stack.Screen name="conversation" />
            {/* R56.4 — le fil DIRECT, sa propre pile (D338 : un fil direct n'est
                pas une `Conversation` sans deal). Un dossier AVEC `_layout.tsx`,
                donc nommé par son dossier, comme son voisin.

                Elle est ici parce que `routes-declarees.spec.ts` l'a exigé à la
                première exécution : *une route absente de cette liste n'hérite
                d'aucune option de pile*, et expo-router l'aurait signalé par un
                avertissement que personne ne lit. */}
            <Stack.Screen name="direct" />
            <Stack.Screen name="user/[slug]" />
          </Stack>
          {/* R32.5 (D293) — LE BANDEAU DE MAINTENANCE, monté UNE fois.
              La passerelle refuse les écritures en 503 `MAINTENANCE` ; le
              client le signale, et ce bandeau le dit. *Une condition globale se
              dit à un seul endroit*, et *on n'arrête pas une app qui marche à
              moitié : les lectures passent.* */}
          <BandeauDeMaintenance />
          {/* Après la pile : le splash peint PAR-DESSUS pendant l'amorçage. */}
          <LaunchGate />
          {/* D154 — et PAR-DESSUS le splash (zIndex 20 contre 10) : le verrou est
              déjà posé quand le splash se dissipe, donc l'écran ne se montre
              jamais en clair à l'ouverture. */}
          <EcranDeVerrou />
          {/* Ne peint rien : il écoute les retours de redirection bancaire (D82 7A). */}
          <StripeRedirectRelay />
          {/* D147 — LA BARRE DE STATUT, POUR TOUTE L'APP ET PLUS POUR UN SEUL ECRAN.
              Elle n'etait montee que dans `welcome.tsx` : partout ailleurs, son
              encre ne suivait pas le theme, donc du texte sombre sur un fond sombre
              des que l'OS passait en sombre. `style="auto"` lit l'apparence COURANTE
              — celle que `Appearance.setColorScheme` vient de poser, pas seulement
              celle de l'OS —, donc elle suit aussi le choix du membre. */}
          <StatusBar style="auto" />
        </ThemeProvider>
        </ActiviteProvider>
      </SessionProvider>
      </VerrouProvider>
      </PreferenceDeThemeProvider>
    </AppIntlProvider>
    </SafeAreaProvider>
  );
}
