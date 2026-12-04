/**
 * D179 lot 3b — **LE TEXTE VIENT DU MODULE PARTAGÉ, plus d'un fichier lu à
 * l'exécution.**
 *
 * Cette page faisait `fs.readFile(process.cwd() + "content/legal/…")`. Deux
 * raisons de changer, et la seconde est la vraie : un chemin résolu depuis
 * `process.cwd()` dépend du répertoire de lancement (il a déjà coûté une
 * journée ailleurs dans ce dépôt), et surtout **le téléphone ne peut pas lire un
 * fichier au lancement** — Metro empaquette des modules.
 *
 * Les quatre markdown vivent donc dans `packages/libs/legal/content/`, et
 * `npm run legal-content` en fait un module que les DEUX fronts lisent. *Un
 * texte juridique recopié d'un front à l'autre est un texte juridique qui
 * divergera.*
 *
 * Le rendu, lui, ne change pas : `react-markdown` + `remark-gfm` côté site.
 */
import LegalDocument from "@/components/legal/LegalDocument";
import { DOCUMENTS_LEGAUX } from "@packages/legal/documents";
import { LEGAL_VERSIONS } from "@packages/legal/versions";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  const fr = locale === "fr";

  return (
    <LegalDocument
      title={fr ? "Politique de confidentialité" : "Privacy Policy"}
      version={LEGAL_VERSIONS.privacy}
      lastUpdated={LEGAL_VERSIONS.privacy}
      content={fr ? DOCUMENTS_LEGAUX.privacy_fr : DOCUMENTS_LEGAUX.privacy_en}
    />
  );
}
