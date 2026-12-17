/**
 * DealCarrierCharter.tsx — R41.6 ⑥ (D344)
 * ========================================
 * Charte Voyageur — encart ambre listant les 6 engagements + avertissement, et
 * **les documents consultables**.
 *
 * ⛔ **CE QUE CE FICHIER DISAIT DE LUI-MÊME, ET QUI ÉTAIT LE DÉFAUT** : *« le
 * pavé i18n "acceptDescPrefix + Contract + Join + CGV + Suffix" pourra être
 * branché plus tard avec des liens cliquables »*. Il ne l'a pas été, et les
 * clés sont restées — annonçant au traducteur une acceptation que l'écran
 * n'affichait pas. **Des clés mortes qui affirment une acceptation sont pires
 * que des clés absentes** : elles font croire le travail fait.
 *
 * ⚠️ **ET LE LIBELLÉ « CGV » A ÉTÉ RETIRÉ, PAS BRANCHÉ** (D344 1G). Les CGV
 * régissent la vente du service de mise en relation **à l'Expéditeur** : les
 * faire accepter au Voyageur lui ferait signer un contrat auquel il n'est pas
 * partie. *Une clé morte ne se réveille pas par principe : on se demande
 * d'abord si elle disait vrai.*
 *
 * Les liens vivent **hors du `<label>`** — à l'intérieur, lire un document
 * cocherait la case, c'est-à-dire que lire reviendrait à accepter (même défaut
 * et même remède que `CharterCheckbox`, lot ①).
 */

"use client";

import { AlertTriangle, Check, ScrollText } from "lucide-react";
import { useTranslations } from "next-intl";
import { adresseDuDocument } from "@/lib/legal/documents-legaux"; // R41.6 ⑥ (D344)
import type { ReactNode } from "react";

type Props = {
  accepted: boolean;
  onChangeAction: (checked: boolean) => void;
  hasError?: boolean;
  errorMessage?: string;
};

/**
 * Les DEUX documents que le Voyageur accepte, dans l'ordre où la case les nomme.
 * **Pas les CGV** : elles lient l'Expéditeur (D344 1G).
 */
const DOCUMENTS_ACCEPTES = ["carrier-charter", "transport-contract"] as const;

/**
 * La clé i18n du libellé — **littérale**, jamais interpolée sur le nom du slug
 * (leçon D179 3a : une clé calculée se type toujours et manque au dictionnaire
 * en silence).
 *
 * Un lien porte le NOM du document (« Charte Voyageur »), pas la phrase de la
 * case (« J'accepte la Charte Voyageur ») : *un lien se lit hors de sa phrase.*
 */
const LIBELLE_DU_DOCUMENT: Record<(typeof DOCUMENTS_ACCEPTES)[number], string> = {
  "carrier-charter": "title",
  "transport-contract": "acceptContractLabel",
};

export default function DealCarrierCharter({
                                             accepted,
                                             onChangeAction,
                                             hasError = false,
                                             errorMessage,
                                           }: Props) {
  const t = useTranslations("carrierDealRequest");

  const engagements = [
    t("charter.verifyContent"),
    t("charter.refuseSuspicious"),
    t("charter.transportCarefully"),
    t("charter.deliverWithCode"),
    t("charter.respectCustoms"),
    t("charter.reportIncident"),
  ];

  const borderColor = hasError
    ? "border-red-400 dark:border-red-900"
    : "border-amber-200 dark:border-amber-900/40";

  return (
    <div
      className={`rounded-2xl border-2 bg-amber-50 p-4 transition-colors dark:bg-amber-950/30 ${borderColor}`}
    >
      <div className="mb-1 flex items-center gap-2 text-corps font-semibold text-amber-900 dark:text-amber-200">
        <ScrollText size={16} className="text-amber-700 dark:text-amber-400" />
        <span>{t("charter.title")}</span>
      </div>
      <p className="mb-3 text-xs uppercase tracking-wider text-amber-800/70 dark:text-amber-300/70">
        {t("charter.subtitle")}
      </p>

      <p className="mb-2 text-corps font-medium text-amber-900 dark:text-amber-100">
        {t("charter.intro")}
      </p>

      <ul className="mb-3 space-y-1.5">
        {engagements.map((engagement, i) => (
          <li
            key={i}
            className="flex items-start gap-2 text-corps leading-relaxed text-amber-900/90 dark:text-amber-200/90"
          >
            <span className="mt-1.5 inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-amber-700 dark:bg-amber-400" />
            <span>{parseBold(engagement)}</span>
          </li>
        ))}
      </ul>

      <p className="mb-4 text-xs italic leading-snug text-amber-800/80 dark:text-amber-300/80">
        {t("charter.disclaimer")}
      </p>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-white p-3 hover:bg-amber-100/50 dark:border-amber-900/60 dark:bg-slate-950/70 dark:hover:bg-amber-950/30">
        <span
          className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border-2 transition-colors ${
            accepted
              ? "border-amber-700 bg-amber-700 dark:border-amber-500 dark:bg-amber-500"
              : "border-amber-400 bg-white dark:border-amber-700 dark:bg-slate-900"
          }`}
        >
          {accepted && <Check size={13} className="text-white" strokeWidth={3} />}
        </span>
        <span className="flex-1 text-corps leading-snug text-amber-900 dark:text-amber-100">
          {t("charter.acceptTitle")}
        </span>
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => onChangeAction(e.target.checked)}
          className="sr-only"
        />
      </label>

      {/* Les DEUX documents acceptés, consultables — hors du label. */}
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-[1.5]">
        {DOCUMENTS_ACCEPTES.map((slug) => (
          <li key={slug}>
            <a
              href={adresseDuDocument(slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-amber-900 underline underline-offset-2 hover:no-underline dark:text-amber-200"
            >
              {t(`charter.${LIBELLE_DU_DOCUMENT[slug]}`)}
            </a>
          </li>
        ))}
      </ul>

      {hasError && errorMessage && (
        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-red-700 dark:text-red-400">
          <AlertTriangle size={12} />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}

function parseBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}
