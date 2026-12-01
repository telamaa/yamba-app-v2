/**
 * provider.tsx — la langue de l'application (lot i18n D36, ordre D44).
 * ====================================================================
 * Le moteur est `use-intl` — le cœur de next-intl : mêmes fichiers ICU, même
 * `useTranslations` que le web. Ordre D44 transposé au mobile : la préférence
 * du COMPTE (`preferredLocale`, apprise au login et à /auth/me) prime sur la
 * langue de l'appareil ; un visiteur sans compte lit la langue du téléphone.
 * À chaque changement effectif, la langue est reposée dans `locale-state`
 * pour que le client API l'envoie en `x-locale`.
 */
import { useLocales } from 'expo-localization';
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
import { IntlProvider } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { updateMyLocale } from '@/lib/api/privacy.api';
import {
  choisirLaLangue,
  faudraitPousserLaLangue,
} from '@/lib/preference-de-langue';
import { ecrireLaLangueLocale, lireLaLangueLocale } from '@/lib/langue-store';

import { setCurrentLocale } from './locale-state';
import { MESSAGES } from './messages';

type PreferredLocaleSetter = (raw: string | null | undefined) => void;

const PreferredLocaleContext = createContext<PreferredLocaleSetter>(() => {});

/** À appeler quand la session apprend (login, /auth/me) ou perd (logout) la
 *  préférence de langue du compte. `null` = retour à la langue de l'appareil. */
export function usePreferredLocaleSetter(): PreferredLocaleSetter {
  return useContext(PreferredLocaleContext);
}

/** Ce que l'écran de réglages appelle pour changer la langue. */
export type ChangementDeLangue = (choix: SupportedLocale) => Promise<void>;

const ContexteDeChangement = createContext<{
  changer: ChangementDeLangue;
  /** `false` tant que le trousseau n'a pas répondu — l'écran n'affiche alors aucun choix actif. */
  prete: boolean;
}>({ changer: async () => undefined, prete: false });

export function useChangementDeLangue() {
  return useContext(ContexteDeChangement);
}

export function AppIntlProvider({ children }: { children: ReactNode }) {
  const deviceTag = useLocales()[0]?.languageTag;
  // **D147 — LA VALEUR BRUTE DU COMPTE, ET NON DÉJÀ RÉSOLUE.** L'ancienne version
  // faisait `setPreferred(resolveLocale(raw))`, et `resolveLocale` **replie
  // toujours** sur le français : un compte portant `"de"` aurait donc servi du
  // français sans que l'appareil soit JAMAIS consulté — un repli qui se fait
  // passer pour un choix. On garde le brut, et `choisirLaLangue` arbitre avec un
  // garde STRICT qui sait dire « cette source ne sait rien ».
  const [compte, setCompte] = useState<string | null>(null);
  const [local, setLocal] = useState<SupportedLocale | null>(null);
  const [prete, setPrete] = useState(false);

  // Le trousseau répond de façon asynchrone. Tant qu'il n'a pas répondu, l'app
  // affiche la langue du compte ou de l'appareil : il n'y a rien à retarder,
  // contrairement au thème, où un éclair de mauvaise couleur se verrait.
  useEffect(() => {
    let vivant = true;
    void lireLaLangueLocale().then((choix) => {
      if (!vivant) return;
      setLocal(choix);
      setPrete(true);
    });
    return () => {
      vivant = false;
    };
  }, []);

  // D44 — le compte d'abord, puis l'appareil. L'ORDRE INVERSE de celui du thème,
  // et c'est D147 1A : une langue appartient à la personne, un thème à l'écran.
  const locale = choisirLaLangue({ compte, local, appareil: deviceTag });

  // Le client API (hors React) doit dire la même langue que l'écran.
  useEffect(() => {
    setCurrentLocale(locale);
  }, [locale]);

  const setter = useMemo<PreferredLocaleSetter>(
    () => (raw) => setCompte(raw ?? null),
    []
  );

  /** Garde la dernière valeur POUSSÉE : deux gestes rapides, une seule requête utile. */
  const dernierPousse = useRef<SupportedLocale | null>(null);

  const changer = useCallback<ChangementDeLangue>(
    async (choix) => {
      setLocal(choix);
      await ecrireLaLangueLocale(choix);

      // Connecté, le choix DEVIENT la langue du compte : les deux sources ne
      // divergent donc jamais, et c'est ce qui rend l'ordre « compte d'abord »
      // indolore pour le membre. Un échec est silencieux à l'écran — la langue
      // affichée est déjà la bonne —, mais il laisse la langue des E-MAILS
      // inchangée, ce que `privacy.api.ts` dit explicitement.
      if (!faudraitPousserLaLangue(choix, compte) || dernierPousse.current === choix) return;
      dernierPousse.current = choix;
      try {
        await updateMyLocale(choix);
        setCompte(choix);
      } catch {
        dernierPousse.current = null; // la prochaine tentative réessaiera
      }
    },
    [compte]
  );

  const changement = useMemo(() => ({ changer, prete }), [changer, prete]);

  return (
    <PreferredLocaleContext.Provider value={setter}>
      <ContexteDeChangement.Provider value={changement}>
        <IntlProvider locale={locale} messages={MESSAGES[locale]}>
          {children}
        </IntlProvider>
      </ContexteDeChangement.Provider>
    </PreferredLocaleContext.Provider>
  );
}
