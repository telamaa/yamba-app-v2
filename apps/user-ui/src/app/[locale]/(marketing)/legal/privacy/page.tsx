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
 * Les markdown vivent donc dans `packages/libs/legal/content/`, et
 * `npm run legal-content` en fait un module que les DEUX fronts lisent. *Un
 * texte juridique recopié d'un front à l'autre est un texte juridique qui
 * divergera.*
 *
 * **R41.6 ② (D342)** : le titre et la version ne sont plus écrits ici. Trois
 * pages sont nées le même jour, et une table qui ignore deux pages sur cinq
 * n'est pas une table — *une source de vérité qu'on n'importe pas est un
 * commentaire* (D110).
 *
 * Le rendu, lui, ne change pas : `react-markdown` + `remark-gfm` côté site.
 */
import LegalDocument from "@/components/legal/LegalDocument";
import {
  texteDuDocument,
  titreDuDocument,
  versionDuDocument,
} from "@/lib/legal/documents-legaux";
import type { Locale } from "@/i18n/routing";

const SLUG = "privacy" as const;

type Props = {
  params: Promise<{ locale: Locale }>;
};

export default async function PrivacyPage({ params }: Props) {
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
