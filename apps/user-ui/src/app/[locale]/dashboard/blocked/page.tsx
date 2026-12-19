import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Ban } from "lucide-react";
import BlockedMembersList from "@/components/blocage/BlockedMembersList";
import type { Locale } from "@/i18n/routing";

/**
 * D245 — « Membres bloqués », la page qui RELIT l'état.
 *
 * Même forme que `dashboard/following` : une colonne de lecture étroite, un
 * en-tête, une liste. Elle est donc RECENSÉE dans
 * `lib/layout/largeur-de-page.spec.ts` comme la trentième colonne étroite du
 * dépôt — *une colonne de plus ne passe pas en silence* (D110).
 */
type Params = { locale: Locale };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blocage.liste" });
  return { title: `${t("titre")} — Yamba` };
}

export default async function BlockedPage({ params }: { params: Promise<Params> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blocage.liste" });

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 lg:px-6 lg:py-8">
      <header className="mb-6">
        <div className="mb-2 flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <Ban size={16} strokeWidth={2.2} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white lg:text-2xl">
            {t("titre")}
          </h1>
        </div>
        <p className="ml-12 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{t("description")}</p>
      </header>

      <BlockedMembersList />
    </div>
  );
}
