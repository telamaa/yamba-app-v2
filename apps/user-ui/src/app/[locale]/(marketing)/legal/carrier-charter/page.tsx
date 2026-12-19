/**
 * La charte Voyageur — R41.6 ⑥, D344.
 *
 * Cette page n'existait pas, et le document non plus : le bloc d'acceptation du Voyageur faisait cocher une charte
 * qui n'existait ni en markdown, ni comme version, ni comme page. Elle ne décide rien — tout vient
 * de `lib/legal/documents-legaux.ts`, pour qu'un document ne porte qu'un nom.
 */
import LegalDocument from "@/components/legal/LegalDocument";
import {
  texteDuDocument,
  titreDuDocument,
  versionDuDocument,
} from "@/lib/legal/documents-legaux";
import type { Locale } from "@/i18n/routing";

const SLUG = "carrier-charter" as const;

type Props = { params: Promise<{ locale: Locale }> };

export default async function CarrierCharterPage({ params }: Props) {
  const { locale } = await params;
  const version = versionDuDocument(SLUG);

  return (
    <LegalDocument
      title={titreDuDocument(SLUG, locale)}
      version={version}
      lastUpdated={version}
      content={texteDuDocument(SLUG, locale)}
    />
  );
}
