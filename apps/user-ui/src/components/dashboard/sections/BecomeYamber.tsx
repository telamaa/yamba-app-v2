"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Globe, CreditCard, AlertCircle, CheckCircle2 } from "lucide-react";
import useUser from "@/hooks/useUser";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import SectionHeader from "@/components/dashboard/SectionHeader";
import { CardSection, EmptyState, SettingRow } from "@/components/dashboard/DashboardUI";
import { MANGO } from "@/lib/charte-de-couleurs";


export default function BecomeYamber({ copy }: { copy: DashboardCopy }) {
  const { user } = useUser();
  const router = useRouter();
  // D190 — le nom de la section a UN domicile (`sections.yamber`). L'état vide
  // nomme la destination et son bouton : c'est le même mot, donc la même source.
  const t = useTranslations("dashboard");

  const hasCarrier = user?.roles?.includes("CARRIER");
  const carrierPage = user?.carrierPage;

  // Stripe status — use actual flags, not just stripeAccountId
  const stripeConfigured =
    carrierPage?.stripeOnboardingComplete && carrierPage?.stripeChargesEnabled;
  // Chapitre 7 (recette 01-WEB) : `stripeAccountId` n'est JAMAIS servi par /auth/me (liste blanche) — le libellé
  // « Configuration incomplète » ne s'affichait donc jamais. L'étape d'onboarding, elle, est servie.
  const stripeAccountExists = carrierPage?.onboardingStep === "STRIPE" || (carrierPage?.onboardingStep === "COMPLETE" && !stripeConfigured);

  // Address display
  const addressDisplay = carrierPage?.primaryAddress
    ? carrierPage.primaryAddress.formattedAddress ||
    [carrierPage.primaryAddress.city, carrierPage.primaryAddress.country]
      .filter(Boolean)
      .join(", ") ||
    "—"
    : "—";

  // Stripe status label
  const getStripeLabel = () => {
    if (stripeConfigured) return t("becomeYamber.statusActive");
    if (stripeAccountExists) return t("becomeYamber.statusIncomplete");
    return t("becomeYamber.statusMissing");
  };

  // Stripe action label
  const getStripeAction = () => {
    if (stripeConfigured) return t("becomeYamber.actionManage");
    return t("becomeYamber.actionConfigure");
  };

  // Banner message based on actual status
  const getBannerConfig = () => {
    if (!hasCarrier || !carrierPage) return null;

    if (stripeConfigured) {
      return {
        icon: CheckCircle2,
        text: t("becomeYamber.onboardingDone"),
        bg: "bg-emerald-50 dark:bg-emerald-500/10",
        border: "border-emerald-200 dark:border-emerald-800",
        textColor: "text-emerald-700 dark:text-emerald-400",
        iconColor: "text-emerald-700",
      };
    }

    return {
      icon: AlertCircle,
      text: t("becomeYamber.profileActiveStripeMissing"),
      bg: "bg-amber-50 dark:bg-amber-500/10",
      border: "border-amber-200 dark:border-amber-800",
      textColor: "text-amber-700 dark:text-amber-400",
      iconColor: "text-amber-700",
    };
  };

  const banner = getBannerConfig();

  return (
    <>
      <SectionHeader section="yamber" subtitle={copy.yamber.sub} />

      {hasCarrier && carrierPage ? (
        <>
          {/* Status banner */}
          {banner && (
            <div
              className={`mb-6 flex items-center gap-3 rounded-xl border p-4 ${banner.bg} ${banner.border}`}
            >
              <banner.icon size={20} className={banner.iconColor} />
              <span className={`text-corps font-medium ${banner.textColor}`}>
                {banner.text}
              </span>
            </div>
          )}

          <CardSection>
            <SettingRow
              label={t("becomeYamber.profileNameLabel")}
              description={carrierPage.name ?? "—"}
              actionLabel={copy.edit}
              onAction={() => router.push("/carrier/onboarding?step=profile")}
            />
            <SettingRow
              label="Bio"
              description={carrierPage.bio ?? "—"}
              actionLabel={copy.edit}
              onAction={() => router.push("/carrier/onboarding?step=profile")}
            />
            <SettingRow
              label={t("becomeYamber.mainAddressLabel")}
              description={addressDisplay}
              actionLabel={copy.edit}
              onAction={() => router.push("/carrier/onboarding?step=profile")}
            />
            <SettingRow
              label="Stripe Connect"
              description={getStripeLabel()}
              actionLabel={getStripeAction()}
              onAction={() => {
                if (stripeConfigured) {
                  // TODO: open Stripe dashboard or manage page
                  router.push("/dashboard/wallet");
                } else {
                  // Redirect to Stripe onboarding step
                  router.push("/carrier/onboarding?step=stripe");
                }
              }}
              // variant={!stripeConfigured ? "warning" : "default"}
            />
          </CardSection>

          {/* CTA to configure Stripe if not done */}
          {!stripeConfigured && (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-500/10">
              <div className="flex items-start gap-3">
                <CreditCard size={20} className="mt-0.5 flex-shrink-0 text-amber-700" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                    {t("becomeYamber.configureTitle")}
                  </p>
                  <p className="mt-1 text-corps text-amber-600 dark:text-amber-400">
                    {t("becomeYamber.configureBody")}
                  </p>
                  <button
                    type="button"
                    onClick={() => router.push("/carrier/onboarding?step=stripe")}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-corps font-semibold text-white transition-colors hover:opacity-90"
                    style={{ backgroundColor: MANGO.repos }}
                  >
                    <CreditCard size={14} />
                    {t("becomeYamber.configureCta")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon={Globe}
          title={t("sections.yamber")}
          description={copy.yamber.sub}
          actionLabel={t("sections.yamber")}
          onAction={() => router.push("/carrier/onboarding")}
        />
      )}
    </>
  );
}
