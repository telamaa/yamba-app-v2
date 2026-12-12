"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useTripsBadge } from "@/hooks/useTripsBadge";
import {
  MOBILE_TAB_SECTIONS,
  MOBILE_TABS,
  NAV_GROUPS,
  HOME_ITEM,
  resolveSectionKey,
  MobileTab,
  type SectionKey,
} from "@/app/[locale]/dashboard/dashboard.config";
import { CLASSES_BARRE } from "@/lib/barre-mobile-du-site";

// Helper local : résout une SectionKey vers son path URL (slug ou key)
function getPathForSection(key: SectionKey): string {
  if (HOME_ITEM.key === key) return HOME_ITEM.slug ?? HOME_ITEM.key;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.key === key) return item.slug ?? item.key;
    }
  }
  return key;
}

function getActiveMobileTab(pathname: string): MobileTab {
  const segment = pathname.split("/").pop() ?? "";
  const resolvedKey = resolveSectionKey(segment);

  for (const [tab, sections] of Object.entries(MOBILE_TAB_SECTIONS)) {
    if ((sections as string[]).includes(resolvedKey)) {
      return tab as MobileTab;
    }
  }
  return "home";
}

export default function DashboardMobileNav() {
  const pathname = usePathname();
  const t = useTranslations("dashboard.sections"); // ← FIXED: namespace ajouté
  const activeTab = getActiveMobileTab(pathname ?? "");
  // A44 : ce qui attend le Voyageur (demandes, brouillons) — visible sans ouvrir l'onglet
  const activityBadge = useTripsBadge();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex justify-around border-t border-slate-100 bg-white pb-[env(safe-area-inset-bottom)] pt-2 dark:border-slate-900 dark:bg-slate-950">
      {MOBILE_TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const Icon = tab.icon;
        const firstSection = MOBILE_TAB_SECTIONS[tab.key][0];
        const firstSectionPath = getPathForSection(firstSection);

        return (
          <Link
            key={tab.key}
            href={`/dashboard/${firstSectionPath}`}
            // D249 — les deux états viennent des JETONS, et ils suivent le thème.
            // Le style en ligne posait une seule couleur pour les deux thèmes ; et
            // l'état au repos avait ses deux gris PERMUTÉS (2,56:1 en clair).
            className={[
              "flex flex-col items-center gap-0.5 px-2 py-1 text-xs",
              isActive ? "font-medium" : CLASSES_BARRE.repos,
            ].join(" ")}
          >
            <span className={`relative ${isActive ? CLASSES_BARRE.actifIcone : ""}`}>
              <Icon size={22} />
              {tab.key === "activity" && activityBadge > 0 && (
                <span
                  aria-label={String(activityBadge)}
                  className="absolute -right-2.5 -top-1.5 grid min-h-[16px] min-w-[16px] place-items-center rounded-full bg-mango px-1 text-[10px] font-bold leading-none text-slate-950"
                >
                  {activityBadge > 9 ? "9+" : activityBadge}
                </span>
              )}
            </span>
            <span className={isActive ? CLASSES_BARRE.actifLibelle : undefined}>
              {t(tab.labelKey)}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
