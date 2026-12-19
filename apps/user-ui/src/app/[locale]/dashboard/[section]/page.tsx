"use client";
import { useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";
import { buildDashboardCopy } from "../dashboard.copy";
import {
  DEFAULT_SECTION,
  resolveSectionKey,
} from "../dashboard.config";
import DashboardSectionRenderer from "@/components/dashboard/DashboardSectionRenderer";

export default function DashboardSectionPage() {
  const params = useParams<{ section: string }>();
  const router = useRouter();
  const { lang } = useUiPreferences();
  const isFr = lang === "fr";
  // R72 ④ — les mots viennent du dictionnaire ; `isFr` ne sert plus qu'aux
  // écrans qui le reçoivent encore en prop (lot ⑤).
  const t = useTranslations("dashboard");
  const copy = useMemo(() => buildDashboardCopy(t), [t]);

  const segment = params?.section ?? "home";
  // resolveSectionKey gère les aliases (payments/wallet → finances, create)
  // et retombe sur DEFAULT_SECTION pour un segment inconnu.
  const resolved = resolveSectionKey(segment);
  const isValid = segment === "home" || resolved !== DEFAULT_SECTION;

  useEffect(() => {
    if (!isValid) {
      router.replace("/dashboard/home");
    }
  }, [isValid, router]);

  if (!isValid) return null;

  return (
    <DashboardSectionRenderer section={resolved} copy={copy} isFr={isFr} />
  );
}
