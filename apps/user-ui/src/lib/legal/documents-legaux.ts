/**
 * documents-legaux.ts — un document légal a UN nom, et ce module le porte (R41.6, D342)
 * =====================================================================================
 * **Pourquoi ce module existe.** Les deux pages légales d'origine écrivaient leur
 * titre en dur (`fr ? "Conditions générales…" : "Terms of Service"`) et allaient
 * chercher elles-mêmes leur clé dans `DOCUMENTS_LEGAUX`. À deux pages, c'est une
 * répétition ; à cinq, c'est **cinq endroits où un document peut changer de nom
 * sans que le reste suive** — et R41.6 est né exactement de ça : trois liens
 * écrits dans un composant, pointant vers des pages qui n'existaient pas.
 *
 * *Une source de vérité qu'on n'importe pas est un commentaire* (D110). Les cinq
 * pages consomment donc cette table, y compris les deux qui marchaient déjà :
 * une table que deux fichiers sur cinq ignorent n'est pas une table.
 *
 * ── CE QUE LA TABLE TIENT ENSEMBLE ──────────────────────────────────────────
 *   · le **slug** = le dossier de la route = le nom du fichier markdown ;
 *   · la **clé** du module généré (`sales_terms`), dérivée du slug par le
 *     générateur (`-` → `_`) ;
 *   · la **version**, lue dans `LEGAL_VERSIONS` et jamais recopiée ;
 *   · les deux **titres**, dans l'ordre où le lecteur les verra.
 *
 * Zéro import de React, de Next ou d'axios : le harnais d'A224 doit pouvoir
 * l'éprouver.
 */
import { DOCUMENTS_LEGAUX } from "@packages/legal/documents";
import { LEGAL_VERSIONS } from "@packages/legal/versions";

/**
 * Le slug d'un document : son dossier de route ET son nom de fichier markdown.
 *
 * ⚠️ **Aucun acronyme français ici.** `/legal/cgv` était le seul de l'espace
 * d'URL (`/en/legal/cgv` ne veut rien dire) ; il n'avait jamais servi — la page
 * n'existait pas — donc le renommer ne casse aucun lien (D342 1I).
 */
export const SLUGS_DE_DOCUMENT = [
  "terms",
  "privacy",
  "sales-terms",
  "transport-contract",
  "shipper-charter",
  "carrier-charter",
] as const;

export type SlugDeDocument = (typeof SLUGS_DE_DOCUMENT)[number];

/** La clé du module généré, dérivée du slug comme le fait le générateur. */
export function cleDuDocument(slug: SlugDeDocument): string {
  return slug.replace(/-/g, "_");
}

type Titres = { readonly fr: string; readonly en: string };

const TITRES: Readonly<Record<SlugDeDocument, Titres>> = {
  terms: { fr: "Conditions générales d'utilisation", en: "Terms of Service" },
  privacy: { fr: "Politique de confidentialité", en: "Privacy Policy" },
  "sales-terms": { fr: "Conditions générales de vente", en: "Terms of Sale" },
  "transport-contract": { fr: "Contrat de transport", en: "Transport Contract" },
  "shipper-charter": { fr: "Charte Expéditeur", en: "Shipper Charter" },
  "carrier-charter": { fr: "Charte Voyageur", en: "Traveler Charter" },
};

/** Le titre du document, dans la langue du lecteur. */
export function titreDuDocument(slug: SlugDeDocument, locale: string): string {
  return locale.toLowerCase().startsWith("en") ? TITRES[slug].en : TITRES[slug].fr;
}

/**
 * Le texte du document.
 *
 * **Repli sur le français, jamais sur une chaîne vide** : un document juridique
 * absent est pire qu'un document dans la mauvaise langue — le membre a le droit
 * de lire ce qu'il a accepté. C'est la règle que le téléphone applique déjà
 * (`apps/mobile/src/lib/aide.ts`), et les deux fronts ne peuvent pas répondre
 * différemment à la même question.
 */
export function texteDuDocument(slug: SlugDeDocument, locale: string): string {
  const cle = cleDuDocument(slug);
  const anglais = locale.toLowerCase().startsWith("en");
  const textes = DOCUMENTS_LEGAUX as Readonly<Record<string, string>>;
  const texte = anglais ? textes[`${cle}_en`] : textes[`${cle}_fr`];
  const francais = textes[`${cle}_fr`] ?? "";
  return texte && texte.length > 0 ? texte : francais;
}

/** La version en vigueur, lue dans `LEGAL_VERSIONS` et jamais recopiée. */
export function versionDuDocument(slug: SlugDeDocument): string {
  const versions = LEGAL_VERSIONS as Readonly<Record<string, string>>;
  return versions[cleDuDocument(slug)] ?? "";
}

/** L'adresse d'une page, telle qu'elle s'écrit dans un lien du produit. */
export function adresseDuDocument(slug: SlugDeDocument): string {
  return `/legal/${slug}`;
}
