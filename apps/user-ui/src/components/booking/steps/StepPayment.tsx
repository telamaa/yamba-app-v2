/**
 * StepPayment.tsx — étape 4 : UN seul Payment Element (B2, A30 ; D83 7A)
 * =======================================================================
 * Carte, PayPal, Apple Pay et Google Pay vivent DANS le Payment Element de
 * Stripe (automatic_payment_methods côté serveur) : plus de radios maison —
 * moins de code, moins d'erreurs, et le portefeuille du navigateur apparaît
 * tout seul là où il est disponible.
 *
 * Le bouton « Payer » est dans le récap (sidebar / bottom sheet) : l'étape
 * enregistre auprès du hook une fonction `confirm` qui appelle
 * stripe.confirmPayment sans redirection (sauf 3-D Secure et les moyens à
 * redirection — PayPal : return_url, puis D82 7A au retour).
 *
 * D83 7A — le jumeau web de l'écran mobile de choix. Le site GARDE le Payment
 * Element (il dessine déjà ses onglets : lui superposer une liste maison
 * dédoublerait le choix), mais il lui devait trois choses que l'écran mobile
 * s'est données, et que `../payment-methods.ts` porte en fonctions pures :
 * la LANGUE de Yamba plutôt que celle du navigateur, NOTRE ordre (la carte
 * d'abord, comme sur mobile), et l'HONNÊTETÉ quand l'empreinte n'accepte
 * aucun moyen — un message, pas un cadre vide.
 */

"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { FlaskConical, RefreshCw, Route as RouteIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { TipBlock, TrustBadge } from "../BookingFormUi";
import type { PaymentIntentInfo, PriceBreakdown } from "../booking.types";
import { acceptedMethods, elementsLocale, hasPayableMethod } from "../payment-methods";
import type { ConfirmPaymentFn } from "../useBookingCheckout";
import { formatMoney } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";
import { MANGO } from "@/lib/charte-de-couleurs";

type Props = {
  price: PriceBreakdown;
  intent: PaymentIntentInfo | null;
  intentLoading: boolean;
  intentError: string | null;
  onRetryAction: () => void;
  registerConfirmAction: (fn: ConfirmPaymentFn | null) => void;
};

const AFTER_PAYMENT_KEYS = ["step1", "step2", "step3", "step4", "step5"] as const;

let cachedStripePromise: Promise<Stripe | null> | null = null;
function getStripePromise(): Promise<Stripe | null> | null {
  if (cachedStripePromise) return cachedStripePromise;
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) return null;
  cachedStripePromise = loadStripe(key);
  return cachedStripePromise;
}

export default function StepPayment({ price, intent, intentLoading, intentError, onRetryAction, registerConfirmAction }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const stripePromise = useMemo(() => getStripePromise(), []);
  const isDark = useIsDarkMode();
  const afterPayment = AFTER_PAYMENT_KEYS.map((key) => t(`step4.afterPayment.${key}`));
  // D123 — `undefined` comme étiquette, c'est la langue du NAVIGATEUR, pas
  // celle de l'interface : un visiteur anglophone sur le site en français
  // lisait un montant à point sur le bouton qui débite. Et le symbole était
  // collé derrière le nombre, place fausse en anglais.
  const amountLabel = formatMoney(price.total, intlTagFor(locale));

  // Le Payment Element peut échouer à se charger APRÈS un intent valide
  // (clé publiable d'un autre compte que la clé secrète, réseau, adblock…).
  // Sans ce garde-fou, l'échec est silencieux : une boîte vide.
  const [elementError, setElementError] = useState(false);
  useEffect(() => setElementError(false), [intent?.paymentIntentId]);

  return (
    <div className="px-4 py-5 md:px-0 md:py-0">
      <h1 className="mb-1.5 text-[19px] font-medium tracking-tight md:text-[22px]">{t("step4.title")}</h1>
      <p className="mb-5 text-[13px] text-slate-500 dark:text-slate-400 md:mb-6 md:text-[14px]">{t("step4.subtitle")}</p>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        {intentError || elementError ? (
          <div className="space-y-3">
            <p className="text-[13px] text-slate-700 dark:text-slate-300">
              {intentError ?? t("step4.elementLoadError")}
            </p>
            <button
              type="button"
              onClick={onRetryAction}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw size={15} /> {t("step4.retry")}
            </button>
          </div>
        ) : intentLoading || !intent ? (
          <div className="flex min-h-[120px] items-center justify-center gap-3 text-[13px] text-slate-500 dark:text-slate-400">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-mango" />
            {t("step4.loadingMessage")}
          </div>
        ) : intent.provider === "FAKE" ? (
          <div className="flex items-start gap-3 text-[13px] text-slate-700 dark:text-slate-300">
            <span className="mt-0.5 rounded-md bg-teal-700/10 p-1.5 text-teal-700 dark:bg-teal-700/30 dark:text-teal-300">
              <FlaskConical size={16} />
            </span>
            <p>{t("step4.testMode", { amount: amountLabel })}</p>
          </div>
        ) : !hasPayableMethod(intent) ? (
          // D83 4A — l'empreinte a été posée, mais le fournisseur n'a résolu
          // AUCUN moyen compatible. Le Payment Element rendrait un cadre vide ;
          // on le dit, et on propose de réessayer (une intention recréée peut
          // très bien en porter, si la configuration du compte a changé).
          <div className="space-y-3">
            <p className="text-[13px] text-slate-700 dark:text-slate-300">{t("step4.noMethod")}</p>
            <button
              type="button"
              onClick={onRetryAction}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw size={15} /> {t("step4.retry")}
            </button>
          </div>
        ) : stripePromise && intent.clientSecret ? (
          <Elements
            key={intent.paymentIntentId}
            stripe={stripePromise}
            options={{
              clientSecret: intent.clientSecret,
              // La langue de YAMBA. Sans elle, le Payment Element suit le
              // navigateur : lu en français, payé en anglais (D83 7A).
              locale: elementsLocale(locale),
              appearance: {
                theme: isDark ? "night" : "stripe",
                variables: { colorPrimary: MANGO.repos, borderRadius: "8px", fontSizeBase: "14px" },
              },
            }}
          >
            <PaymentForm
              methodOrder={acceptedMethods(intent.paymentMethodTypes)}
              registerConfirmAction={registerConfirmAction}
              onLoadErrorAction={() => setElementError(true)}
            />
          </Elements>
        ) : (
          <p className="text-[13px] text-slate-600 dark:text-slate-400">{t("step4.stripeMissing")}</p>
        )}
      </div>

      <div className="mt-6">
        <TipBlock icon={<RouteIcon size={16} />} title={t("step4.afterPayment.title")} items={afterPayment} ordered />
      </div>

      <TrustBadge message={t("step4.trustStripe")} />
    </div>
  );
}

/** Dans le contexte <Elements> : expose `confirm` au hook de checkout. */
function PaymentForm({
  methodOrder,
  registerConfirmAction,
  onLoadErrorAction,
}: {
  methodOrder: string[];
  registerConfirmAction: (fn: ConfirmPaymentFn | null) => void;
  onLoadErrorAction: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const t = useTranslations("booking");

  useEffect(() => {
    if (!stripe || !elements) {
      registerConfirmAction(null);
      return;
    }
    registerConfirmAction(async () => {
      const { error } = await stripe.confirmPayment({
        elements,
        redirect: "if_required", // 3-D Secure seulement : sinon on reste sur la page
        confirmParams: { return_url: `${window.location.origin}${window.location.pathname}` },
      });
      if (error) return { ok: false, message: error.message ?? t("step4.confirmFailed") };
      return { ok: true };
    });
    return () => registerConfirmAction(null);
  }, [stripe, elements, registerConfirmAction, t]);

  return (
    <PaymentElement
      options={{
        layout: { type: "tabs", defaultCollapsed: false },
        // NOTRE ordre : la carte d'abord, comme les lignes de l'écran mobile.
        // `paymentMethodOrder` se règle ICI, sur l'élément — et non dans les
        // options d'`Elements`, où il n'existe pas en mode `clientSecret`
        // (mesuré : TS2353). Ce qu'on abandonne en le forçant, Stripe le dit :
        // par défaut l'élément ordonne DYNAMIQUEMENT, par utilisateur. On
        // préfère qu'un membre qui passe du site à l'app retrouve le même
        // premier choix. Une liste vide laisse l'ordre de Stripe intact, donc
        // un serveur plus ancien ne change rien.
        paymentMethodOrder: methodOrder,
      }}
      onLoadError={(event) => {
        // La vraie cause (ex. « No such payment_intent » = clé publiable d'un
        // AUTRE compte Stripe que la clé secrète du serveur) est pour le dev ;
        // l'utilisateur reçoit un message générique + Réessayer.
        console.error("[StepPayment] Payment Element load error:", event.error?.message ?? event.error);
        onLoadErrorAction();
      }}
    />
  );
}

function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setIsDark(root.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}
