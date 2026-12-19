"use client";

import { useTranslations } from "next-intl";

import type { SectionKey } from "@/app/[locale]/dashboard/dashboard.config";

/**
 * L'en-tête d'une section du tableau de bord — D190.
 *
 * **IL NE PREND PLUS DE `title`, ET C'EST TOUT L'OBJET DU LOT.** Le titre d'une
 * section et son libellé dans la barre latérale sont *le même mot* ; ils avaient
 * QUATRE domiciles : `messages/{fr,en}/dashboard.json` (`sections.*`, lu par la
 * barre), `dashboard.copy.ts` (huit titres recopiés), l'espace de noms propre de
 * quatre sections, et trois littéraux nus dans les vitrines de développement.
 * Le comptage disait neuf doublons exacts et trois DIVERGENCES, dont une qui ne
 * se voyait qu'en anglais (`Following` dans la barre, `Followed Travelers` en
 * titre de page).
 *
 * Le composant résout donc le libellé lui-même, à partir de la CLÉ. Deux
 * conséquences voulues :
 *
 *   - on ne peut plus écrire un titre de section ailleurs — *une charte ne se
 *     défait pas par malveillance, elle se défait par une prop de trop* (D105,
 *     le `BackButton` qui n'expose aucun `size`) ;
 *   - une clé fautive est une erreur de COMPILATION, pas un libellé manquant à
 *     l'écran — `SectionKey` est l'union des sections réelles, et *ce qu'un
 *     contrôle requis peut attraper, il doit l'attraper* (D126).
 *
 * `subtitle` reste libre : c'est du CONTENU (« 3 messages non lus »,
 * « Tes paiements, gains et versements »), pas le nom d'un lieu. La règle ne
 * porte que sur le mot qui nomme la destination.
 */
type Props = {
  section: SectionKey;
  /**
   * ⚠️ **FACULTATIF depuis R77.4.** Il l'est devenu parce qu'un écran a eu
   * raison de s'en passer : « Mes versements » porte une carte qui dit déjà
   * « À recevoir — ce que Yamba te doit », et le sous-titre répétait la même
   * chose quatre lignes plus haut. *Deux lignes qui disent la même chose n'en
   * disent pas plus : elles repoussent le contenu vers le bas.*
   *
   * Il reste du CONTENU, donc il reste libre — et les autres sections le
   * passent toujours.
   */
  subtitle?: string;
};

export default function SectionHeader({ section, subtitle }: Props) {
  const t = useTranslations("dashboard");

  return (
    <div className="mb-6">
      <h1 className="text-xl font-medium text-slate-900 dark:text-white">
        {t(`sections.${section}`)}
      </h1>
      {subtitle !== undefined && (
        <p className="mt-1 text-corps text-slate-500 dark:text-slate-400">{subtitle}</p>
      )}
    </div>
  );
}
