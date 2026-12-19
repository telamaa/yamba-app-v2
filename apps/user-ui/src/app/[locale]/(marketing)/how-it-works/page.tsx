/**
 * « Comment ça marche » — R55.1 ⑤ (D346).
 *
 * ⚠️ **Cette page ne recopie AUCUNE phrase de la section d'accueil.** Les huit
 * étapes viennent du module partagé (`lib/marketing/parcours.ts`) et des mêmes
 * clés i18n : *deux textes pour une même explication divergent* (D110), et ici
 * la divergence porterait sur ce que le produit PROMET.
 *
 * Ce qu'elle ajoute est ce qu'un bandeau d'accueil ne peut pas porter : la
 * chronologie de l'argent, le code de livraison, ce qui se passe quand ça se
 * passe mal, et les limites. *Une page « comment ça marche » qui répète le
 * résumé n'ajoute rien ; celle qui répond aux questions d'après sert à quelque
 * chose.*
 */
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import PageDeContenu, {
  EncartDeLimite,
  SectionDeContenu,
} from "@/components/marketing/PageDeContenu";
import {
  ETAPES_DU_PARCOURS,
  FACES_DU_PARCOURS,
  cleDeLaDescription,
  cleDuTitre,
} from "@/lib/marketing/parcours";
import { adresseDuDocument } from "@/lib/legal/documents-legaux";
import type { Locale } from "@/i18n/routing";

type Props = { params: Promise<{ locale: Locale }> };

/** Les jalons de l'argent, dans l'ordre où ils arrivent. */
const JALONS_DE_L_ARGENT = ["authorize", "capture", "escrow", "window", "payout"] as const;

/** Les trois cas d'« ça se passe mal », dans l'ordre de gravité croissante. */
const CAS_DIFFICILES = ["refused", "cancelled", "disputed"] as const;

export default async function HowItWorksPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "marketing.howItWorks" });
  const etapes = await getTranslations({ locale, namespace: "home.how" });

  return (
    <PageDeContenu famille={t("family")} titre={t("title")} chapo={t("intro")}>
      {FACES_DU_PARCOURS.map((face) => (
        <SectionDeContenu key={face} titre={t(`faces.${face}`)}>
          <ol className="space-y-4">
            {ETAPES_DU_PARCOURS[face].map((etape, i) => (
              <li key={etape} className="flex gap-4">
                <span className="mt-0.5 grid h-7 w-7 flex-shrink-0 place-items-center rounded-full bg-mango text-xs font-bold text-slate-950">
                  {i + 1}
                </span>
                <span>
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {etapes(cleDuTitre(face, etape))}
                  </strong>{" "}
                  — {etapes(cleDeLaDescription(face, etape))}
                </span>
              </li>
            ))}
          </ol>
        </SectionDeContenu>
      ))}

      <SectionDeContenu titre={t("money.title")}>
        <p>{t("money.intro")}</p>
        <ol className="space-y-3 border-l-2 border-slate-200 pl-5 dark:border-slate-700">
          {JALONS_DE_L_ARGENT.map((jalon) => (
            <li key={jalon}>
              <strong className="font-semibold text-slate-900 dark:text-white">
                {t(`money.steps.${jalon}.title`)}
              </strong>{" "}
              — {t(`money.steps.${jalon}.description`)}
            </li>
          ))}
        </ol>
      </SectionDeContenu>

      <SectionDeContenu titre={t("code.title")}>
        <p>{t("code.body")}</p>
        <p>{t("code.never")}</p>
      </SectionDeContenu>

      <SectionDeContenu titre={t("wrong.title")}>
        <dl className="space-y-4">
          {CAS_DIFFICILES.map((cas) => (
            <div key={cas}>
              <dt className="font-semibold text-slate-900 dark:text-white">
                {t(`wrong.cases.${cas}.question`)}
              </dt>
              <dd className="mt-1">{t(`wrong.cases.${cas}.answer`)}</dd>
            </div>
          ))}
        </dl>
      </SectionDeContenu>

      <EncartDeLimite titre={t("limits.title")}>
        <p>{t("limits.body")}</p>
      </EncartDeLimite>

      <SectionDeContenu titre={t("documents.title")}>
        <p>{t("documents.intro")}</p>
        <ul className="space-y-1">
          {(
            [
              ["sales-terms", "salesTerms"],
              ["transport-contract", "transportContract"],
              ["shipper-charter", "shipperCharter"],
              ["carrier-charter", "carrierCharter"],
            ] as const
          ).map(([slug, cle]) => (
            <li key={slug}>
              <Link
                href={adresseDuDocument(slug)}
                className="font-medium text-teal-700 underline underline-offset-2 hover:no-underline dark:text-teal-400"
              >
                {t(`documents.${cle}`)}
              </Link>
            </li>
          ))}
        </ul>
      </SectionDeContenu>
    </PageDeContenu>
  );
}
