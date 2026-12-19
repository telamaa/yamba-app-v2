/**
 * Le contrat de transport — R41.6 ②, D342.
 *
 * Cette page n'existait pas : le tunnel de réservation faisait accepter un contrat de transport
 * dont le lien rendait **404**, mesuré le 13/12. Elle ne décide rien — tout vient
 * de `lib/legal/documents-legaux.ts`, pour qu'un document ne porte qu'un nom.
 */
import LegalDocument from "@/components/legal/LegalDocument";
import {
  texteDuDocument,
  titreDuDocument,
  versionDuDocument,
} from "@/lib/legal/documents-legaux";
import type { Locale } from "@/i18n/routing";

const SLUG = "transport-contract" as const;

type Props = { params: Promise<{ locale: Locale }> };

export default async function TransportContractPage({ params }: Props) {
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
