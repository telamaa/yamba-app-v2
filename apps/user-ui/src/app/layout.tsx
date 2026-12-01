import "./global.css";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import React from "react";
import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { THEME_COOKIE, estUnTheme, themeInitScript } from "@/components/theme/theme";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata = {
  title: "Yamba",
  description: "Yamba description",
};

/**
 * Root layout — MUST contain <html> and <body> tags (Next.js 16 requirement).
 *
 * The <html lang="..."> attribute carries the REQUEST locale (`getLocale()`, resolved by
 * next-intl from the `[locale]` segment / middleware). It used to be hard-coded to "fr" with a
 * promise that the locale layout would update it — nothing ever did (recette 01-WEB 5.1,
 * WEB-ACC-2 : `/en` was served with `lang="fr"`).
 *
 * All providers and UI chrome are in app/[locale]/layout.tsx — SAUF le thème, qui vit ICI :
 *
 * - le <script> anti-flash est rendu par CE layout (composant SERVEUR, premier enfant du <body>) :
 *   son HTML est adopté à l'hydratation et échappe à tout REMONTAGE client — là où next-themes le
 *   rendait DANS un composant client, recréé (et signalé par React 19 : « Encountered a script tag
 *   while rendering React component ») au moindre remontage. UNE limite, apprise à l'écran le
 *   18/09 : si l'HYDRATATION ÉCHOUE quelque part, React régénère l'arbre entier côté client et
 *   recrée aussi ce script-ci — l'avertissement redevient possible, mais comme SYMPTÔME d'un vrai
 *   bug (l'écart d'hydratation), qu'il faut corriger à sa source (cf. usePersistedFormState, qui
 *   en portait un). La bibliothèque, elle, n'a pas de version corrigée (0.4.6, mars 2025).
 * - le ThemeProvider (maison, `components/theme/`) reste au-dessus du segment [locale] pour que la
 *   bascule FR/EN ne perde pas l'état du thème.
 */
export default async function RootLayout({
                                     children,
                                   }: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();

  /**
   * D147 — L'AMORCE DU COMPTE, LUE DANS UN COOKIE ET NON PAR UN APPEL RÉSEAU.
   *
   * Sur un appareil NEUF, `localStorage` est vide : sans amorce, le membre qui a réglé
   * « sombre » recevrait le site en clair à sa première visite depuis ce navigateur. Il
   * faut donc que le SERVEUR connaisse sa préférence avant d'émettre le premier octet.
   *
   * **Un cookie, et pas un `fetch` vers `/auth/me`.** Un appel réseau dans le layout
   * racine serait payé à CHAQUE rendu de CHAQUE page, et rendrait tout l'arbre dynamique
   * pour un seul mot. Le cookie est lu à coût nul — c'est exactement ainsi que next-intl
   * porte la langue dans `NEXT_LOCALE`, donc le motif existe déjà dans cette application.
   *
   * Il est écrit côté client par `<SemeurDeTheme>` quand `/auth/me` répond, et effacé à la
   * déconnexion. S'il est absent ou illisible, `themeInitScript` retombe sur le défaut :
   * l'amorce est un CONFORT pour l'appareil neuf, jamais une condition de bon rendu.
   */
  const amorceBrute = (await cookies()).get(THEME_COOKIE)?.value;
  const amorce = estUnTheme(amorceBrute) ? amorceBrute : null;

  return (
    <html lang={locale} className={plusJakarta.variable} suppressHydrationWarning>
    <body className="min-h-screen bg-white font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-50">
    {/* Anti-flash : s'exécute pendant le parse, avant tout contenu — voir theme.ts */}
    <script dangerouslySetInnerHTML={{ __html: themeInitScript(amorce) }} />
    <ThemeProvider amorce={amorce}>{children}</ThemeProvider>
    <Toaster
      position="top-right"
      richColors
      closeButton
      toastOptions={{ duration: 6000 }}
    />
    </body>
    </html>
  );
}
