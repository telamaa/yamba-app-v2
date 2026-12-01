/**
 * preference-de-theme-context.tsx — qui détient le choix de thème (D147)
 * ======================================================================
 * Jumeau d'`AppIntlProvider` pour la langue, et délibérément calqué sur lui :
 * un `setter` exposé par contexte, que `SessionProvider` appelle quand la
 * session APPREND ou PERD la préférence du compte (login, `/auth/me`, logout).
 * Deux réglages qui se ressemblent doivent se câbler pareil, sinon le prochain
 * lecteur cherche une raison là où il n'y en a pas.
 *
 * ── CE QUE CE FOURNISSEUR NE FAIT PAS ───────────────────────────────────────
 * Il ne **rend** aucun thème. Il n'y a pas de contexte de couleurs ici, pas de
 * `ThemeProvider` maison : il pose la surcharge au système et s'arrête là. Les
 * écrans continuent de lire `useTheme()` et `useColorScheme()` comme avant —
 * c'est ce qui rend ce lot petit, et c'est ce qui fait que les contrôles natifs
 * suivent aussi. *Un thème appliqué par le système n'a pas besoin d'être
 * distribué par React.*
 *
 * ── L'ORDRE DES TROIS SOURCES, ET POURQUOI IL COMPTE ────────────────────────
 * ① le choix local, lu au montage (asynchrone — le trousseau) ;
 * ② la valeur du compte, qui arrive plus tard (la session résout après le
 *    montage) ;
 * ③ le défaut.
 *
 * `choisirLaPreference` tranche à chaque fois que l'une des deux premières
 * bouge, et **le local l'emporte toujours** : un compte qui se résout trois
 * secondes après l'ouverture ne doit pas reprendre au membre le thème qu'il
 * voit déjà. C'est la forme D106 du problème — *l'ordre dans lequel deux
 * mécanismes corrects arrivent décide du résultat*.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { updateMyPreferences } from '@/lib/api/privacy.api';

import {
  DEFAULT_THEME_PREFERENCE,
  choisirLaPreference,
  faudraitPousser,
  isThemePreference,
  type ThemePreference,
} from './preference-de-theme';
import { appliquerAuSysteme, ecrireLeChoixLocal, lireLeChoixLocal } from './theme-store';

type ContextePreferenceDeTheme = {
  /** La préférence qui gagne, les trois sources arbitrées. */
  preference: ThemePreference;
  /** `false` tant que le trousseau n'a pas répondu — l'écran n'affiche alors aucun choix comme actif. */
  prete: boolean;
  /** Le membre choisit. Mémorise localement, applique, et pousse au compte si besoin. */
  definir: (choix: ThemePreference) => Promise<void>;
};

const Contexte = createContext<ContextePreferenceDeTheme | null>(null);

/** Hors fournisseur : un contexte inerte plutôt qu'un plantage. */
const INERTE: ContextePreferenceDeTheme = {
  preference: DEFAULT_THEME_PREFERENCE,
  prete: false,
  definir: async () => undefined,
};

export function usePreferenceDeTheme(): ContextePreferenceDeTheme {
  return useContext(Contexte) ?? INERTE;
}

type SetterDeCompte = (brut: string | null | undefined) => void;

const ContexteDuCompte = createContext<SetterDeCompte>(() => {});

/**
 * À appeler quand la session apprend (login, `/auth/me`) ou perd (logout) la
 * préférence de thème du compte. `null` = le compte n'a plus rien à dire ; le
 * choix local, s'il existe, reste en place — se déconnecter ne change pas
 * l'apparence de l'appareil qu'on tient.
 */
export function useThemeDuCompteSetter(): SetterDeCompte {
  return useContext(ContexteDuCompte);
}

export function PreferenceDeThemeProvider({ children }: { children: ReactNode }) {
  const [local, setLocal] = useState<ThemePreference | null>(null);
  const [compte, setCompte] = useState<string | null>(null);
  const [prete, setPrete] = useState(false);

  // Le trousseau répond de façon asynchrone. Tant qu'il n'a pas répondu, on
  // n'applique RIEN : poser `system` par anticipation retirerait la surcharge
  // que le membre a choisie, le temps d'un éclair.
  useEffect(() => {
    let vivant = true;
    void lireLeChoixLocal().then((choix) => {
      if (!vivant) return;
      setLocal(choix);
      setPrete(true);
    });
    return () => {
      vivant = false;
    };
  }, []);

  const preference = useMemo(() => choisirLaPreference({ local, compte }), [local, compte]);

  // Appliquer au système à chaque fois que l'arbitrage change — et seulement
  // une fois le trousseau lu, pour la raison ci-dessus.
  useEffect(() => {
    if (prete) appliquerAuSysteme(preference);
  }, [prete, preference]);

  const setterDuCompte = useMemo<SetterDeCompte>(
    () => (brut) => setCompte(isThemePreference(brut) ? brut : null),
    []
  );

  /**
   * On évite de repousser au serveur ce qu'il porte déjà. La référence garde la
   * dernière valeur POUSSÉE, et non celle du compte : sans elle, deux gestes
   * rapides enverraient deux requêtes dont la seconde pourrait arriver avant la
   * première — la course que ce dépôt a payée trois fois (A195/A196/A197).
   */
  const dernierPousse = useRef<ThemePreference | null>(null);

  const definir = useCallback(
    async (choix: ThemePreference) => {
      setLocal(choix);
      appliquerAuSysteme(choix);
      await ecrireLeChoixLocal(choix);

      // Le serveur n'est qu'un AMORÇAGE (D147 1A) : son échec ne change rien à
      // ce que le membre voit, donc il ne remonte pas à l'écran.
      if (!faudraitPousser(choix, compte) || dernierPousse.current === choix) return;
      dernierPousse.current = choix;
      try {
        await updateMyPreferences({ themePreference: choix });
        setCompte(choix);
      } catch {
        dernierPousse.current = null; // la prochaine tentative réessaiera
      }
    },
    [compte]
  );

  const valeur = useMemo<ContextePreferenceDeTheme>(
    () => ({ preference, prete, definir }),
    [preference, prete, definir]
  );

  return (
    <ContexteDuCompte.Provider value={setterDuCompte}>
      <Contexte.Provider value={valeur}>{children}</Contexte.Provider>
    </ContexteDuCompte.Provider>
  );
}
