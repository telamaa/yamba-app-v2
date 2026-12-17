/**
 * aide.ts — ce que l'écran « Aide » décide (D179 lot 3b)
 * =======================================================
 * Choisir un document, sa version et sa langue sont des **règles**, pas du
 * rendu : elles vivent donc ici, où le harnais (A223) peut les éprouver.
 */
import { DOCUMENTS_LEGAUX } from '@packages/legal/documents';
import { LEGAL_VERSIONS } from '@packages/legal/versions';

/**
 * Les documents que l'app sait montrer. Une union fermée : pas de surprise.
 *
 * **Les trois derniers sont arrivés avec R41.6 (D342)**, et le téléphone en avait
 * autant besoin que le site : l'écran de charte ouvrait
 * `Linking.openURL('https://yamba.app/fr/legal/charte-expediteur')` — *une
 * redirection vers le site*, interdite par la consigne permanente, **vers une
 * adresse qui n'a jamais existé**, et seulement en français (l'anglais pointait
 * un quatrième slug). *Une adresse écrite dans un dictionnaire de traduction est
 * une adresse que personne ne vérifie : elle se fait traduire comme une phrase.*
 *
 * Les clés valent le PRÉFIXE du module généré, donc `snake_case` ; le slug de
 * route, lui, s'écrit avec des tirets. `slugDuDocument` fait la conversion, en
 * un seul endroit.
 */
export const CLES_DE_DOCUMENT = [
  'terms',
  'privacy',
  'sales_terms',
  'transport_contract',
  'shipper_charter',
  'carrier_charter',
] as const;
export type CleDeDocument = (typeof CLES_DE_DOCUMENT)[number];

/** Le slug de route (`shipper-charter`) depuis la clé (`shipper_charter`). */
export function slugDuDocument(cle: CleDeDocument): string {
  return cle.replace(/_/g, '-');
}

/** La clé depuis le slug de route, ou `undefined` si le slug est inconnu. */
export function cleDepuisLeSlug(slug: string | undefined): CleDeDocument | undefined {
  const cle = (slug ?? '').replace(/-/g, '_');
  return CLES_DE_DOCUMENT.find((c) => c === cle);
}

/**
 * L'adresse du support.
 *
 * **Elle est écrite ici et pas lue d'une variable d'environnement, et c'est
 * délibéré** : `SUPPORT_EMAIL` est une variable SERVEUR (notification-service,
 * les e-mails de litige). L'exposer au client demanderait une `EXPO_PUBLIC_*`,
 * donc une valeur embarquée dans le bundle — *ce qui est embarqué dans un
 * bundle est public de toute façon*, et une adresse de support est publique par
 * nature. On évite ainsi une variable de plus à oublier sur un environnement.
 *
 * La valeur est celle du défaut documenté dans `.env.example`, et une fiche la
 * compare à ce que le site affiche : deux adresses de support valent moins
 * qu'une.
 */
export const ADRESSE_DU_SUPPORT = 'support@yamba.app';

/**
 * Le texte du document, dans la langue du lecteur.
 *
 * **Repli sur le français, pas sur une chaîne vide** : un document juridique
 * absent est pire qu'un document dans la mauvaise langue — le membre a le droit
 * de lire ce qu'il a accepté, et les deux langues disent la même chose.
 */
export function documentLegal(cle: CleDeDocument, langue: string): string {
  const anglais = langue.toLowerCase().startsWith('en');
  const texte = anglais ? DOCUMENTS_LEGAUX[`${cle}_en`] : DOCUMENTS_LEGAUX[`${cle}_fr`];
  return texte.length > 0 ? texte : DOCUMENTS_LEGAUX[`${cle}_fr`];
}

/**
 * La version du document — celle que l'inscription fait accepter
 * (`LEGAL_VERSIONS`), donc la même source. *Un document juridique sans version
 * est un document qu'on ne peut pas citer.*
 */
export function versionDuDocument(cle: CleDeDocument): string {
  return LEGAL_VERSIONS[cle];
}

/**
 * La clé i18n du titre — **littérale**, jamais interpolée (leçon D179 3a) : une
 * clé calculée (`documents.${cle}`) se type toujours et manque au dictionnaire
 * en silence, défaut mesuré par D83 (`payment-i18n.spec.ts`, 58 fiches).
 */
export function titreDuDocument(cle: CleDeDocument): string {
  switch (cle) {
    case 'privacy':
      return 'documents.confidentialite';
    case 'sales_terms':
      return 'documents.cgv';
    case 'transport_contract':
      return 'documents.contratDeTransport';
    case 'shipper_charter':
      return 'documents.charteExpediteur';
    case 'carrier_charter':
      return 'documents.charteVoyageur';
    default:
      return 'documents.cgu';
  }
}
