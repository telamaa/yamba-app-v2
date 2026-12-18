import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import Header from "@/components/layout/Header";
import HtmlLang from "@/components/layout/HtmlLang";
import { UiPreferencesProvider } from "@/components/providers/UiPreferencesProvider";
import SemeurDeTheme from "@/components/theme/SemeurDeTheme"; // D147
import RangeurDesEspaces from "@/components/providers/RangeurDesEspaces";
import SessionExpiredGate from "@/components/providers/SessionExpiredGate";
import { ToastProvider } from "@/components/ui/Toast";
import { routing, type Locale } from "@/i18n/routing";
import Providers from "@/app/[locale]/providers";
import MaintenanceBanner from "@/components/layout/MaintenanceBanner";
import ConsentBanner from "@/components/layout/ConsentBanner";
import AnalyticsProvider from "@/components/layout/AnalyticsProvider";

// Generate static params for all supported locales at build time
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Locale layout — wraps content with i18n providers + app chrome.
 *
 * Next.js 16 note:
 * - <html> and <body> tags are in the ROOT layout (app/layout.tsx).
 * - This layout only wraps children with providers and adds Header.
 *
 * Footer policy:
 * - Le Footer n'est PAS rendu ici (il polluerait les pages d'action user :
 *   search, dashboard, trips/create, auth, carrier onboarding, etc.).
 * - Il est rendu uniquement par le layout `(marketing)/layout.tsx` qui
 *   couvre les pages marketing/contenu : home, help, legal, about, etc.
 *
 * Layout guidelines:
 * - Le wrapper extérieur gère uniquement `pt-[78px]` pour réserver la place
 *   du Header fixed, sans imposer de container.
 * - Chaque page gère son propre container via <AppContainer> ou équivalent.
 *
 * Background system (palette canvas vs. card):
 * - Light mode: canvas `bg-slate-50` (#F8FAFC, très subtil), cards `bg-white`
 *   → les cards ressortent par contraste de luminosité.
 * - Dark mode: canvas `bg-slate-950` (inherit du body), cards `bg-slate-900`
 *   → mêmes mécaniques, inversées (les cards sont plus claires que le canvas).
 * - `min-h-screen` garantit que la teinte couvre le viewport même sur pages
 *   courtes.
 */
export default async function LocaleLayout({
                                             children,
                                             params,
                                           }: {
  children: React.ReactNode;
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;

  // Validate locale
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering for this locale
  setRequestLocale(locale);

  return (
    <NextIntlClientProvider>
      <Providers>
        {/* ThemeProvider : dans app/layout.tsx (root) — voir la note là-bas */}
        <UiPreferencesProvider>
          <ToastProvider>
            {/* A89 — « Ta session a expiré » : ici, sous UiPreferencesProvider + ToastProvider (LoginForm en dépend) */}
            <SessionExpiredGate />
            {/* D147 — ne peint rien : il porte la preference du COMPTE dans un cookie,
                pour que le layout RACINE amorce le bon theme des le premier octet sur un
                appareil neuf. Sous `Providers` parce qu'il lit `useUser()`. */}
            <SemeurDeTheme />
            {/* R00.5 — ne peint rien : à l'arrivée d'un membre, il déménage l'espace du
                visiteur dans le sien (une réservation peut commencer sans compte) et purge
                les espaces des autres comptes, filet pour un départ interrompu. */}
            <RangeurDesEspaces />
            {/* Recette 01-WEB 5.1 (WEB-ACC-2) : <html lang> suit la langue après une bascule côté client */}
            <HtmlLang locale={locale} />
            <Header />
            {/* ANO-WEB-89 — `pb-[var(--yamba-consent-space)]` : la bannière de consentement réserve sa place
                (elle recouvrait le bouton principal des écrans courts) ; 0 dès qu'elle n'est plus là. */}
            <div className="min-h-screen bg-slate-50 pt-[78px] pb-[var(--yamba-consent-space,0px)] dark:bg-slate-950">
              {/* C-PR8c (D64) — annonce / lecture seule, lu sur le gateway toutes les 60 s */}
              <MaintenanceBanner />
              {children}
              {/* D66 — mesure d'audience : bannière opt-in, pages vues et identité seulement après consentement */}
              <ConsentBanner />
              <AnalyticsProvider />
            </div>
          </ToastProvider>
        </UiPreferencesProvider>
      </Providers>
    </NextIntlClientProvider>
  );
}
