"use client";

/**
 * Help.tsx — « Aide », et seulement ce qui mène quelque part (D179 lot 3b)
 * =========================================================================
 * **CE QUE CE FICHIER FAISAIT, ET C'EST MESURÉ.** Quatre rangées rendues en
 * `<button type="button">` **sans aucun `onClick`** : « Comment fonctionne
 * Yamba ? », « Comment créer un trajet ? », « Paiements et remboursements » et
 * « Contacter le support » — cette dernière AFFICHANT `support@yamba.app` en
 * sous-titre sans ouvrir de messagerie. Quatre portes peintes sur un mur.
 *
 * C'est le défaut A205 que ce dépôt nomme depuis un an : **une porte sans
 * destination n'est pas une porte.** Et c'est ce qui a fait écarter ces rangées
 * du portage mobile (D179) — *on ne porte pas une porte morte, on la retire là
 * où elle est.*
 *
 * Trois rangées restent, et chacune mène à quelque chose de réel : les deux
 * documents légaux et la messagerie du support. Les trois rangées « FAQ /
 * guides » reviendront **avec leur contenu**, pas avant.
 */
import { ChevronRight, FileText, Mail, Shield } from "lucide-react";
import { Link } from "@/i18n/navigation";
import SectionHeader from "@/components/dashboard/SectionHeader";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import { ADRESSE_DU_SUPPORT } from "@/lib/aide";

import { useTranslations } from "next-intl";
type Rangee = {
  titre: string;
  sous: string;
  href: string;
  externe?: boolean;
  Icone: typeof Mail;
};

export default function Help({ copy }: { copy: DashboardCopy }) {
  // R72 ⑧ — les libellés viennent du dictionnaire. *Un booléen de langue
  // ne répond qu'à « est-ce du français ? », jamais à « laquelle ».*
  const t = useTranslations("dashboard");
  const rangees: Rangee[] = [
    {
      titre: t("help.writeToUs"),
      sous: ADRESSE_DU_SUPPORT,
      href: `mailto:${ADRESSE_DU_SUPPORT}?subject=${encodeURIComponent(t("help.mailSubject"))}`,
      externe: true,
      Icone: Mail,
    },
    {
      titre: t("help.termsTitle"),
      sous: t("help.termsSub"),
      href: "/legal/terms",
      Icone: FileText,
    },
    {
      titre: t("help.privacyTitle"),
      sous: t("help.privacySub"),
      href: "/legal/privacy",
      Icone: Shield,
    },
  ];

  const classe =
    "mb-1.5 flex w-full items-center gap-3 rounded-lg bg-white px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-900";

  return (
    <>
      <SectionHeader section="help" subtitle={copy.help.sub} />

      {rangees.map(({ titre, sous, href, externe, Icone }) => {
        const contenu = (
          <>
            <Icone size={16} className="flex-shrink-0 text-slate-500 dark:text-slate-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-corps font-medium text-slate-900 dark:text-white">
                {titre}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sous}</div>
            </div>
            <ChevronRight size={16} className="flex-shrink-0 text-slate-500 dark:text-slate-400" />
          </>
        );
        /**
         * Un `mailto:` n'est pas une route de l'application : il sort par une
         * ancre ordinaire. `Link` de next-intl préfixerait la locale et
         * fabriquerait `/fr/mailto:…`.
         */
        return externe === true ? (
          <a key={href} href={href} className={classe}>
            {contenu}
          </a>
        ) : (
          <Link key={href} href={href} className={classe}>
            {contenu}
          </Link>
        );
      })}
    </>
  );
}
