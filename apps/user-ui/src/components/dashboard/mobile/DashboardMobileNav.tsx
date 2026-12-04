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
import { MANGO } from "@/lib/charte-de-couleurs";

const MANGO_DARK = MANGO.profond;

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
            className={[
              "flex flex-col items-center gap-0.5 px-2 py-1 text-[10px]",
              isActive ? "font-medium" : "",
            ].join(" ")}
            style={{ color: isActive ? MANGO_DARK : undefined }}
          >
            <span className="relative">
              <Icon
                size={22}
                className={isActive ? "" : "text-slate-400 dark:text-slate-500"}
              />
              {tab.key === "activity" && activityBadge > 0 && (
                <span
                  aria-label={String(activityBadge)}
                  className="absolute -right-2.5 -top-1.5 grid min-h-[16px] min-w-[16px] place-items-center rounded-full bg-mango px-1 text-[10px] font-bold leading-none text-slate-950"
                >
                  {activityBadge > 9 ? "9+" : activityBadge}
                </span>
              )}
            </span>
            <span
              className={isActive ? "" : "text-slate-400 dark:text-slate-500"}
            >
              {t(tab.labelKey)}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
