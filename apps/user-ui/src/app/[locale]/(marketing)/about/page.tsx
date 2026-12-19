/**
 * « À propos » — R55.1 ⑤ (D346).
 *
 * ⛔ **Ce n'est PAS une page d'entreprise, et c'est une contrainte assumée.**
 * Les neuf données société (raison sociale, siège, capital, RCS, directeur de
 * publication, hébergeur…) sont `null` dans `MENTIONS_LEGALES` et attendent le
 * propriétaire (**R57.1**). Raconter ici une entreprise, une équipe ou une
 * histoire de fondation **inventerait exactement ce que R55.1 a refusé
 * d'inventer pour les mentions légales**.
 *
 * Cette page dit donc **ce que le produit est, ce qu'il n'est pas, et pourquoi
 * il existe** — chaque affirmation étant vérifiable dans le code ou dans les
 * documents juridiques. **Zéro chiffre de traction** : *un chiffre d'activité
 * inventé est une publicité mensongère, et il ne se rattrape pas par une note de
 * bas de page.*
 */
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import PageDeContenu, {
  EncartDeLimite,
  SectionDeContenu,
} from "@/components/marketing/PageDeContenu";
import { ANCRE_DU_PARCOURS } from "@/lib/marketing/parcours";
import type { Locale } from "@/i18n/routing";

type Props = { params: Promise<{ locale: Locale }> };

/** Les trois engagements du produit, dans l'ordre où ils protègent. */
const ENGAGEMENTS = ["escrow", "code", "mediation"] as const;

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "marketing.about" });

  return (
    <PageDeContenu famille={t("family")} titre={t("title")} chapo={t("intro")}>
      <SectionDeContenu titre={t("why.title")}>
        <p>{t("why.body")}</p>
        <p>{t("why.second")}</p>
      </SectionDeContenu>

      <SectionDeContenu titre={t("promise.title")}>
        <p>{t("promise.intro")}</p>
        <ul className="space-y-3">
          {ENGAGEMENTS.map((cle) => (
            <li key={cle}>
              <strong className="font-semibold text-slate-900 dark:text-white">
                {t(`promise.items.${cle}.title`)}
              </strong>{" "}
              — {t(`promise.items.${cle}.description`)}
            </li>
          ))}
        </ul>
        <p>
          <Link
            href={`/how-it-works#${ANCRE_DU_PARCOURS}`}
            className="font-medium text-teal-700 underline underline-offset-2 hover:no-underline dark:text-teal-400"
          >
            {t("promise.link")}
          </Link>
        </p>
      </SectionDeContenu>

      <EncartDeLimite titre={t("notTitle")}>
        <ul className="space-y-2">
          <li>{t("not.carrier")}</li>
          <li>{t("not.insurer")}</li>
          <li>{t("not.courier")}</li>
        </ul>
      </EncartDeLimite>

      <SectionDeContenu titre={t("contact.title")}>
        <p>{t("contact.body")}</p>
        <p>
          <a
            href={`mailto:${t("contact.email")}`}
            className="font-medium text-teal-700 underline underline-offset-2 hover:no-underline dark:text-teal-400"
          >
            {t("contact.email")}
          </a>
        </p>
      </SectionDeContenu>
    </PageDeContenu>
  );
}
