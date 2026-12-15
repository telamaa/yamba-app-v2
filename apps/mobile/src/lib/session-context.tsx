/**
 * session-context.tsx — la session partagée par les onglets (lot tabs D36).
 * =========================================================================
 * Avant les onglets, l'écran d'accueil amorçait la session pour lui seul.
 * Avec cinq onglets dont trois derrière la porte d'identité, l'état de
 * session devient partagé : UN amorçage au démarrage (refresh en réserve →
 * /auth/me), un seul état lu par la porte, les badges et l'écran Profil.
 * Le serveur reste seul juge (RG-MOB-1) : `user` est ce que /auth/me a
 * répondu, jamais une déduction locale.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { AppState, type AppStateStatus } from 'react-native'; // R18.7 / D336

import { usePreferredLocaleSetter } from '@/i18n/provider';
import { useThemeDuCompteSetter } from '@/lib/preference-de-theme-context'; // D147
import { useDesarmementDuVerrou } from '@/lib/verrou-context'; // D154
import { auxSessionsPerdues } from '@/lib/api/session-events'; // D142 1B
import { storeSessionTokens, type SessionTokens } from '@/lib/api/client';
import { getRefreshToken } from '@/lib/api/token-store'; // R18.7 / D336
/**
 * P0 — **les imports un à un ont DISPARU, et c'est le cœur de la correction.**
 * Ce fichier importait `oublierTousLesFavoris`, `forgetLastSearch` et
 * `clearPublishMemory` nommément, et c'est précisément ce qui a permis au défaut
 * d'exister : la liste était recopiée dans `signOut` et incomplète dans la
 * branche « session perdue ». Le registre la rend INÉNUMÉRABLE ici — on ne peut
 * plus en oublier un parce qu'on n'en nomme aucun.
 *
 * Les mémoires importées ici le seraient encore par les écrans qui s'en servent ;
 * ce module, lui, n'en connaît plus aucune. *Le meilleur garde contre une liste
 * incomplète est l'absence de liste.*
 */
import { nettoyerLaSession } from '@/lib/nettoyage-de-session';
/**
 * **Deux PERSISTANCES qui ne peuvent pas s'inscrire au registre**, et leurs
 * raisons sont nommées ici plutôt que tues :
 * ① le verrou d'application vit dans un contexte React, pas dans un module ;
 * ② `CLE_PROPOSITION_DU_VERROU` est une clé de trousseau, et le module qui la
 *    déclare est PUR (zéro import, pour que le harnais node le charge — A223),
 *    donc il ne peut pas appeler le stockage.
 * Une fiche exige que toute exception au registre porte sa raison.
 */
import { CLE_PROPOSITION_DU_VERROU } from '@/lib/proposition-du-verrou';
import { oublierLeReglage } from '@/lib/stockage-local';
/**
 * Les mémoires s'inscrivent au CHARGEMENT de leur module. Ce fichier doit donc
 * garantir qu'elles sont chargées au moment où il nettoie — sans quoi le
 * registre serait vide à la première déconnexion d'une session où l'écran
 * correspondant n'a jamais été ouvert. **Ces huit imports ne servent QU'À CELA**,
 * et c'est pour cela qu'ils n'importent aucun symbole : *une mémoire qui ne
 * s'inscrit qu'après avoir été utilisée laisse une fenêtre où la sortie ne la
 * voit pas.* Une fiche compare cette liste au recensement de `src/lib`.
 */
import '@/lib/auth-flow-state';
import '@/lib/booking-draft';
import '@/lib/favoris-state';
import '@/lib/last-search';
import '@/lib/payment-choice';
import '@/lib/publish-draft';
import '@/lib/search-draft';
import '@/lib/welcome-state';
import {
  DELAI_DE_LA_REPRISE_TARDIVE_MS,
  delaiAvantLaReprise,
  faudraitReprendreLaSession,
  issueDeLaSession,
} from '@/lib/issue-de-la-session'; // R18, puis R18.7 / D336
import {
  bootstrapSession,
  login,
  logout,
  me,
  type SessionUser,
} from '@/lib/api/auth.api';

export type SessionStatus = 'loading' | 'anonymous' | 'authenticated';

type SessionState = {
  status: SessionStatus;
  user: SessionUser | null;
  /** Connexion : jette l'ApiError du serveur telle quelle (l'écran traduit).
   *  `rememberMe` = le contrat serveur (7 j sans activité, sinon 60 min). */
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<SessionUser>;
  /**
   * D144 lot 2 — adopter une session ouverte par un FOURNISSEUR TIERS.
   *
   * `signIn` échange un mot de passe contre des jetons ; ici les jetons sont déjà là,
   * rendus par `POST /auth/<provider>`. La suite est identique — et c'est le point : la
   * session ne doit pas différer selon la porte d'entrée. *Deux chemins qui ouvrent la
   * même session doivent la peupler de la même façon*, sinon la langue du compte ou la
   * photo manquent d'un côté seulement (D44, D88 5A).
   */
  adopterLesJetons: (tokens: SessionTokens) => Promise<SessionUser>;
  /**
   * D274 — relire `/auth/me` après un geste qui change ce que le compte EST
   * (créer sa page Voyageur ajoute `carrierPage` et le rôle). Ne jette jamais
   * et ne vide pas `user` en cas d'échec.
   */
  rafraichir: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (value === null) {
    throw new Error('useSession() appelé hors de <SessionProvider>');
  }
  return value;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const setPreferredLocale = usePreferredLocaleSetter();
  // D147 — le theme du COMPTE, appris et perdu aux memes instants que la langue.
  // Les deux reglages se ressemblent : ils se cablent pareil, sinon le prochain
  // lecteur cherche une raison la ou il n'y en a pas. Ce que le compte dit ne fait
  // qu'AMORCER : un choix local l'emporte toujours (D147 1A).
  const setThemeDuCompte = useThemeDuCompteSetter();
  // D154 — le verrou d'application se désarme à la déconnexion. Second contexte,
  // forme de D147 : `VerrouProvider` est au-dessus et ne lit pas celui-ci.
  const desarmerLeVerrou = useDesarmementDuVerrou();
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      /**
       * **R18 — ON NE CONCLUT PAS AVANT DE SAVOIR.** Cette restauration faisait :
       *
       *     const sessionUser = hasSession ? await me().catch(() => null) : null;
       *     setStatus(sessionUser !== null ? 'authenticated' : 'anonymous');
       *
       * Le `.catch(() => null)` avalait **toute** panne et concluait « anonyme ».
       * Au rechargement de l'app, le réseau n'est pas toujours prêt : l'écran de
       * connexion s'affichait alors que les jetons étaient valides — d'où le
       * retour *« il me propose de me connecter […] pourtant je reste
       * connecté »*.
       *
       * Deux reprises courtes (300 ms, 900 ms) couvrent le cas visé. Un **refus**
       * du serveur, lui, ne passe par aucune reprise : il conclut tout de suite
       * (R18.6 — une session réellement expirée mène à l'écran de connexion sans
       * attente perceptible).
       */
      for (let tentative = 0; ; tentative += 1) {
        const demarrage = await bootstrapSession();
        let echec: unknown | null = demarrage === 'injoignable' ? new Error('refresh injoignable') : null;
        let sessionUser: SessionUser | null = null;
        if (demarrage === 'restauree') {
          try {
            sessionUser = await me();
          } catch (e) {
            echec = e;
          }
        }
        if (cancelled) return;

        const issue = issueDeLaSession({ aUnJeton: demarrage !== 'aucune', echec });

        if (issue === 'indeterminee') {
          const delai = delaiAvantLaReprise(tentative);
          if (delai !== null) {
            await new Promise((resoudre) => setTimeout(resoudre, delai));
            if (cancelled) return;
            continue;
          }
          /**
           * **REPRISES ÉPUISÉES, et ce qui suit est un ARBITRAGE assumé.** Il
           * faut bien afficher un écran. On conclut « anonyme » — mais **sans
           * toucher aux jetons** : au prochain démarrage, ou à la prochaine
           * requête, la session repartira d'elle-même. *Le pire cas devient une
           * connexion proposée en vain, au lieu d'une session détruite.*
           *
           * L'autre option — rester indéfiniment sur l'écran d'amorce — ferait
           * d'une coupure réseau un blocage total : un remède plus coûteux que
           * le défaut.
           */
        }

        setUser(sessionUser);
        setPreferredLocale(sessionUser?.preferredLocale ?? null);
        setThemeDuCompte(sessionUser?.themePreference ?? null);
        setStatus(issue === 'authentifiee' ? 'authenticated' : 'anonymous');
        return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setPreferredLocale, setThemeDuCompte]);

  /**
   * D142 1B — LE `status` CESSE D'ÊTRE UNE PHOTO PRISE AU DÉMARRAGE.
   *
   * Il était calculé une seule fois, au montage. Quand le rafraîchissement
   * échouait en cours de route, le client jetait les jetons et **personne
   * n'était prévenu** : l'app se croyait connectée jusqu'au prochain
   * démarrage, proposait des gestes qui échouaient tous, et affichait une
   * identité qui n'existait plus.
   *
   * On n'appelle PAS `signOut()` ici : il parle au serveur, et le serveur a
   * déjà refusé. On enregistre seulement ce qui est vrai.
   */
  useEffect(
    () =>
      auxSessionsPerdues(() => {
        /**
         * **CETTE BRANCHE EST CELLE QUI A FUITÉ.** Elle ne vidait que
         * `clearPublishMemory()` là où `signOut` en vidait six, et c'est par
         * elle que passe la déconnexion pour inactivité — donc le scénario
         * rapporté : compte A déconnecté par inactivité, compte B connecté, les
         * données de A toujours à l'écran.
         *
         * On n'appelle toujours PAS `signOut()` ici : il parle au serveur, et le
         * serveur a déjà refusé. Ce commentaire était juste ; ce qui manquait,
         * c'est que le nettoyage ne soit pas attaché à cet appel réseau.
         */
        setUser(null);
        setPreferredLocale(null);
        setThemeDuCompte(null);
        setStatus('anonymous');
        void nettoyerLaSession();
        // Le verrou protège une SESSION (D154) : le laisser armé poserait un
        // geste biométrique devant un compte qui n'est plus là. Hors registre et
        // nommé, comme la proposition du verrou juste après.
        void desarmerLeVerrou();
        void oublierLeReglage(CLE_PROPOSITION_DU_VERROU);
      }),
    [desarmerLeVerrou, setPreferredLocale, setThemeDuCompte]
  );

  /**
   * **R18.7 / D336 — LA PORTE S'OUVRE AUSSI DANS L'AUTRE SENS.**
   *
   * La restauration ci-dessus renonce après 1,2 s et conclut `anonymous` **sans
   * toucher aux jetons** : c'est l'arbitrage de D256/D257, et il est juste — une
   * coupure réseau ne doit pas devenir un blocage total. Ce qui ne l'était pas,
   * c'est sa **permanence** : `auxSessionsPerdues` fait le chemin
   * `authenticated → anonymous`, et **rien ne faisait l'inverse**. Une seconde
   * d'indisponibilité au démarrage coûtait donc toute la session d'utilisation —
   * *« en étant connecté il me propose la page de connexion »*, vu sur un iPhone
   * réel le 15/12.
   *
   * **La garde n'est pas un drapeau de plus** : il reste un jeton de
   * rafraîchissement ⇒ le serveur n'a **jamais** dit non (`refreshSession` ne les
   * jette que sur un refus). R18.6 tient par construction.
   *
   * **Et la reprise ne repasse jamais par `loading`** : elle PROMEUT en cas de
   * succès et ne fait **rien** sinon. *Un échec de reprise ne doit pas être pire
   * que l'absence de reprise.*
   */
  const reprendre = useCallback(async () => {
    if (!faudraitReprendreLaSession({ statut: status, aUnJetonDeRafraichissement: (await getRefreshToken()) !== null })) {
      return;
    }
    if ((await bootstrapSession()) !== 'restauree') return; // toujours injoignable : on se tait
    /**
     * Ici le `catch` est légitime, et c'est l'inverse du défaut d'origine : il
     * ne **conclut** rien. Échouer laisse l'écran exactement comme il était.
     */
    const repris = await me().catch(() => null);
    if (repris === null) return;
    setUser(repris);
    setPreferredLocale(repris.preferredLocale ?? null);
    setThemeDuCompte(repris.themePreference ?? null);
    setStatus('authenticated');
  }, [setPreferredLocale, setThemeDuCompte, status]);

  /** ① Le retour au premier plan — le motif de `verrou-context.tsx` (D154). */
  useEffect(() => {
    const abonnement = AppState.addEventListener('change', (etat: AppStateStatus) => {
      if (etat === 'active') void reprendre();
    });
    return () => abonnement.remove();
  }, [reprendre]);

  /** ② UNE seule tentative tardive, pour le membre qui n'arrière-plane jamais. */
  useEffect(() => {
    if (status !== 'anonymous') return undefined;
    const minuteur = setTimeout(() => void reprendre(), DELAI_DE_LA_REPRISE_TARDIVE_MS);
    return () => clearTimeout(minuteur);
  }, [reprendre, status]);

  const adopterLesJetons = useCallback(
    async (tokens: SessionTokens) => {
      // Même raison que `signIn` : une porte d'entrée différente ouvre la MÊME
      // session, donc elle doit la peupler de la même façon (D144 lot 2) — et
      // la vider de la même façon avant.
      await nettoyerLaSession();
      await storeSessionTokens(tokens);
      // Même complément que `signIn` : la réponse d'une connexion tierce est une liste
      // blanche courte, sans langue ni photo.
      const fullUser = await me();
      setUser(fullUser);
      setPreferredLocale(fullUser.preferredLocale ?? null);
      setThemeDuCompte(fullUser.themePreference ?? null);
      setStatus('authenticated');
      return fullUser;
    },
    [setPreferredLocale, setThemeDuCompte]
  );

  const signIn = useCallback(
    async (email: string, password: string, rememberMe = false) => {
      /**
       * P0 — **ON NETTOIE AVANT D'ENTRER, et ce n'est pas une ceinture de
       * sécurité en double.** Un compte peut remplacer un autre SANS
       * déconnexion visible : l'application démarre avec une session morte en
       * réserve, l'amorçage échoue en silence, et la connexion suivante est
       * celle d'un autre membre. Dans ce chemin-là, aucune des deux sorties
       * n'a été appelée. *Le nettoyage appartient au changement d'identité, pas
       * au geste de déconnexion.*
       */
      await nettoyerLaSession();
      const sessionUser = await login(email, password, rememberMe);
      // La réponse de `/auth/login` est une liste blanche COURTE : ni langue
      // du compte, ni photo. On la complète donc par `/auth/me` dès que la
      // session est ouverte — sans quoi, juste après la connexion, l'app
      // parlerait la langue de l'APPAREIL (D44) et la pastille d'identité
      // afficherait des initiales alors qu'une photo existe (D88 5A). Un
      // échec ici ne casse PAS la connexion : on garde ce que le login a dit.
      const fullUser = await me().catch(() => null);
      const resolved = fullUser ?? sessionUser;
      setUser(resolved);
      setPreferredLocale(resolved.preferredLocale ?? null);
      setThemeDuCompte(resolved.themePreference ?? null);
      setStatus('authenticated');
      return resolved;
    },
    [setPreferredLocale, setThemeDuCompte]
  );

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
    setPreferredLocale(null);
    // D147 — le compte n'a plus rien à dire sur le thème, mais le choix LOCAL
    // reste : c'est l'apparence de l'APPAREIL, et la reprendre au visiteur
    // suivant serait un changement qu'il n'a pas demandé. Avec la langue, c'est
    // la liste FERMÉE de ce qui survit à une sortie de session.
    setThemeDuCompte(null);
    setStatus('anonymous');
    /**
     * P0 — **les six appels énumérés ici ont disparu au profit du registre.**
     * Ils étaient justes ; le défaut était qu'ils n'existaient qu'ICI, et que
     * la branche « session perdue » en portait deux sur six. Une liste recopiée
     * à deux endroits dérive au premier ajout : *le meilleur garde contre une
     * liste incomplète est l'absence de liste.*
     */
    await nettoyerLaSession();
    // Hors registre et NOMMÉS : voir l'en-tête des imports. « On a déjà proposé
    // le verrou à cette personne » est vrai de LA PERSONNE, pas de l'appareil :
    // le compte suivant doit recevoir la proposition.
    await desarmerLeVerrou();
    await oublierLeReglage(CLE_PROPOSITION_DU_VERROU);
  }, [desarmerLeVerrou, setPreferredLocale, setThemeDuCompte]);

  /**
   * D274 — **relire le compte à la demande.** Le contexte savait déjà appeler
   * `/auth/me` (à la connexion et à l'amorçage) et aucun écran ne pouvait le
   * demander. Il le faut dès qu'un geste change ce que le compte EST : créer sa
   * page Voyageur ajoute `carrierPage` et le rôle, et sans relecture l'onglet
   * Publier continuerait d'afficher son seuil à un membre devenu Voyageur.
   *
   * Un échec ne casse rien et ne vide pas `user` : on garde ce qu'on avait.
   * *Une relecture qui échoue ne doit pas déconnecter* — c'est la règle déjà
   * appliquée à la connexion, trois lignes plus haut.
   */
  const rafraichir = useCallback(async () => {
    const frais = await me().catch(() => null);
    if (frais === null) return;
    setUser(frais);
    setPreferredLocale(frais.preferredLocale ?? null);
    setThemeDuCompte(frais.themePreference ?? null);
  }, [setPreferredLocale, setThemeDuCompte]);

  const value = useMemo(
    () => ({ status, user, signIn, signOut, adopterLesJetons, rafraichir }),
    [status, user, signIn, signOut, adopterLesJetons, rafraichir]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
