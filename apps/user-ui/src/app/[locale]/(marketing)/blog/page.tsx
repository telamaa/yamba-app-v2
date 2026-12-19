/**
 * Le blog — R55.1 ⑤ (D346).
 *
 * ⚠️ **Trois articles, et aucune date.** Ce n'est pas un oubli : *un blog annonce
 * un RYTHME*, et trois articles datés d'aujourd'hui seront dans six mois trois
 * articles vieux de six mois. Les trois sujets sont **intemporels par
 * construction** — ils restent vrais sans mise à jour. **Le rythme est une
 * décision du propriétaire** ; s'il n'en veut pas, le libellé devient « Guides »
 * et la route continue de servir le lien du pied de page.
 *
 * Les articles sont rendus **en entier sur cette page**, sans route par article :
 * trois textes courts ne justifient pas une route dynamique, un fil d'Ariane et
 * un rendu de markdown. *On n'ouvre pas une architecture pour trois fichiers* —
 * et le jour où il y en a trente, la liste de `lib/marketing/articles.ts` est
 * déjà le point d'entrée de cette migration.
 */
import { getTranslations } from "next-intl/server";

import PageDeContenu, { SectionDeContenu } from "@/components/marketing/PageDeContenu";
import { ARTICLES_DU_BLOG, cleDArticle } from "@/lib/marketing/articles";
import type { Locale } from "@/i18n/routing";

type Props = { params: Promise<{ locale: Locale }> };

export default async function BlogPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "marketing.blog" });

  return (
    <PageDeContenu famille={t("family")} titre={t("title")} chapo={t("intro")}>
      {ARTICLES_DU_BLOG.map(({ id, minutes }) => (
        <SectionDeContenu key={id} titre={t(cleDArticle(id, "title"))}>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500 dark:text-slate-400">
            {t("readingTime", { minutes })}
          </p>
          <p className="font-medium text-slate-900 dark:text-white">{t(cleDArticle(id, "lede"))}</p>
          <p>{t(cleDArticle(id, "body"))}</p>
          <p className="rounded-xl border-l-4 border-mango bg-slate-50 py-3 pl-4 pr-3 dark:bg-slate-900">
            <strong className="font-semibold text-slate-900 dark:text-white">
              {t("takeawayLabel")}
            </strong>{" "}
            {t(cleDArticle(id, "takeaway"))}
          </p>
        </SectionDeContenu>
      ))}
    </PageDeContenu>
  );
}
