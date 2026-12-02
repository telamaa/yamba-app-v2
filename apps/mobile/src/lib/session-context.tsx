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

import { usePreferredLocaleSetter } from '@/i18n/provider';
import { oublierTousLesFavoris } from '@/lib/favoris-state'; // D148 1A
import { useThemeDuCompteSetter } from '@/lib/preference-de-theme-context'; // D147
import { useDesarmementDuVerrou } from '@/lib/verrou-context'; // D154
import { forgetLastSearch } from '@/lib/last-search';
import { auxSessionsPerdues } from '@/lib/api/session-events'; // D142 1B
import { storeSessionTokens, type SessionTokens } from '@/lib/api/client';
import { clearPublishMemory } from '@/lib/publish-draft';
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
      const hasSession = await bootstrapSession();
      const sessionUser = hasSession ? await me().catch(() => null) : null;
      if (!cancelled) {
        setUser(sessionUser);
        setPreferredLocale(sessionUser?.preferredLocale ?? null);
        setThemeDuCompte(sessionUser?.themePreference ?? null);
        setStatus(sessionUser !== null ? 'authenticated' : 'anonymous');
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
        setUser(null);
        setPreferredLocale(null);
        setStatus('anonymous');
        clearPublishMemory();
      }),
    [setPreferredLocale, setThemeDuCompte]
  );

  const adopterLesJetons = useCallback(
    async (tokens: SessionTokens) => {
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
    // D147 — le compte n'a plus rien à dire sur le thème, mais le choix LOCAL reste.
    // Il n'est pas oublié avec la session, contrairement à la dernière recherche
    // ci-dessous : une dernière recherche dit quelque chose de celui qui partait,
    // un thème ne dit rien de lui — c'est l'apparence de l'appareil qu'on tient, et
    // la reprendre au visiteur suivant serait un changement qu'il n'a pas demandé.
    setThemeDuCompte(null);
    setStatus('anonymous');
    // D106 — la dernière recherche s'oublie avec la session. Elle peut porter
    // des filtres de confiance et un corridor qui disent quelque chose de
    // celui qui partait ; ils n'ont pas à survivre à sa sortie, ni à
    // s'afficher au visiteur suivant sur le même téléphone.
    forgetLastSearch();
    // Même raison : un trajet à demi écrit appartient à celui qui l'écrivait.
    clearPublishMemory();
    // D148 1A — et les écarts de favoris : un favori dit quelque chose de celui
    // qui l'a posé. Contrairement au THÈME (D147), qui est une propriété de
    // l'appareil et reste, un favori est une propriété de la personne et part.
    oublierTousLesFavoris();
    // D154 — et le verrou d'application. **Il protège une SESSION** : le laisser
    // armé poserait un geste biométrique devant un compte qui n'est plus là, et
    // le visiteur suivant sur ce téléphone le trouverait en travers. C'est le
    // même raisonnement que les favoris juste au-dessus — *une propriété de la
    // personne part avec elle* —, et l'inverse du thème, qui est une propriété
    // de l'appareil et reste.
    await desarmerLeVerrou();
  }, [desarmerLeVerrou, setPreferredLocale, setThemeDuCompte]);

  const value = useMemo(
    () => ({ status, user, signIn, signOut, adopterLesJetons }),
    [status, user, signIn, signOut, adopterLesJetons]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
