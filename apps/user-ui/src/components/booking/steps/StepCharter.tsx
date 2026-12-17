/**
 * StepCharter.tsx
 * ===============
 * Step 3: shipper commitment.
 */

"use client";

import { Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import { CharterBlock, CharterCheckbox, TipBlock } from "../BookingFormUi";
import { adresseDuDocument } from "@/lib/legal/documents-legaux";
import type { Draft, ValidationErrors } from "../booking.types";

type Props = {
  draft: Draft;
  setDraftAction: (updater: (prev: Draft) => Draft) => void;
  errors: ValidationErrors;
};

/**
 * Les trois adresses viennent de la table des documents (R41.6 ②, D342 1I) et ne
 * sont plus écrites ici. **Les trois rendaient 404, mesuré le 13/12 dans
 * Chrome** : elles étaient écrites dans ce composant, donc vraies nulle part
 * ailleurs — *une règle écrite DANS le composant qui s'en sert ne protège qu'une
 * page* (D93). `cgv` était en outre le seul acronyme français de l'espace d'URL.
 */
const CGV_HREF = adresseDuDocument("sales-terms");
const TRANSPORT_CONTRACT_HREF = adresseDuDocument("transport-contract");
const FULL_CHARTER_HREF = adresseDuDocument("shipper-charter");

const HANDOVER_FLOW_KEYS = ["visualInspection", "refusalPossible", "crossPhotos"] as const;
const CHARTER_ITEMS_KEYS = ["noIllicit", "matchDeclared", "customsCompliant"] as const;

export default function StepCharter({ draft, setDraftAction, errors }: Props) {
  const t = useTranslations("booking");

  const allAccepted = draft.charterAccepted && draft.termsAccepted;
  const handleToggle = (checked: boolean) => {
    setDraftAction((prev) => ({
      ...prev,
      charterAccepted: checked,
      termsAccepted: checked,
    }));
  };

  const hasError = Boolean(errors.charterAccepted || errors.termsAccepted);

  const handoverFlow = HANDOVER_FLOW_KEYS.map((key) =>
    t(`step3.handoverFlow.${key}`)
  );
  const charterItems = CHARTER_ITEMS_KEYS.map((key) =>
    t(`step3.charter.${key}`)
  );

  return (
    <div className="px-4 py-5 md:px-0 md:py-0">
      <h1 className="mb-1.5 text-titreDEcran font-medium tracking-tight md:text-grandTitre">
        {t("step3.title")}
      </h1>
      <p className="mb-5 text-corps text-slate-500 dark:text-slate-400 md:text-sm md:mb-6">
        {t("step3.subtitle")}
      </p>

      <TipBlock
        icon={<Lightbulb size={16} />}
        title={t("step3.handoverFlow.title")}
        items={handoverFlow}
      />

      <CharterBlock
        title={t("step3.charter.title")}
        subtitle={t("step3.charter.subtitle")}
        intro={t("step3.charter.intro")}
        items={charterItems}
        disclaimer={t("step3.charter.disclaimer")}
        fullLinkLabel={t("step3.charter.fullLink")}
        onFullLinkClickAction={() => {
          window.open(FULL_CHARTER_HREF, "_blank", "noopener,noreferrer");
        }}
      />

      <CharterCheckbox
        checked={allAccepted}
        onChangeAction={handleToggle}
        title={t("step3.accept.title")}
        engagement={t("step3.accept.engagement")}
        documents={[
          { label: t("step3.accept.charterLabel"), href: FULL_CHARTER_HREF },
          { label: t("step3.accept.cgvLabel"), href: CGV_HREF },
          { label: t("step3.accept.contractLabel"), href: TRANSPORT_CONTRACT_HREF },
        ]}
        hasError={hasError}
      />

      {hasError && (
        <div
          className="mt-2 text-xs font-medium"
        >
          {errors.charterAccepted ?? errors.termsAccepted}
        </div>
      )}
    </div>
  );
}
