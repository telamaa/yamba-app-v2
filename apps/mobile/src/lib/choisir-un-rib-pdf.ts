/**
 * choisir-un-rib-pdf.ts — PRENDRE UN PDF, SANS JAMAIS L'ENVOYER (R78.1).
 * ========================================================================
 * La porte entre le système de fichiers et `lib/versements/extraction-du-rib`,
 * qui est pur. **Ce fichier-ci touche l'appareil ; lui, non** — c'est ce
 * découpage qui rend l'extraction éprouvable par le harnais (A223).
 *
 * ⛔ **LE DOCUMENT NE QUITTE PAS LE TÉLÉPHONE.** Il est lu en mémoire, donné à
 * l'extracteur, et c'est tout : aucun envoi, aucune copie conservée par Yamba,
 * aucune trace dans les journaux. *Ce qu'on ne transporte pas ne fuit pas.*
 *
 * ── LES TROIS REFUS, ET POURQUOI ILS SONT DISTINCTS ────────────────────────
 * `annule` n'est pas une erreur — c'est un geste du membre, et l'écran ne doit
 * rien dire. `type` et `taille` sont des refus qu'il faut EXPLIQUER, parce que
 * le membre peut agir dessus. `lecture` est une panne. *Quatre issues qui se
 * disent de la même façon obligent l'écran à deviner laquelle il affiche.*
 */
import type { RibExtrait } from './versements/extraction-du-rib';
import { extraireLeRib } from './versements/extraction-du-rib';

/**
 * Le plafond. **8 Mo** : un RIB tient en quelques dizaines de kilo-octets ;
 * au-delà, c'est un relevé de deux cents pages ou un scan en pleine
 * résolution, et le lire en mémoire sur un téléphone n'apporte rien.
 */
export const TAILLE_MAXIMALE_OCTETS = 8 * 1024 * 1024;

export type PdfChoisi =
  | { ok: true; nom: string; extrait: RibExtrait }
  | { ok: false; cle: 'annule' | 'type' | 'taille' | 'lecture' | 'indisponible' };

type Asset = { name: string; size?: number; uri: string; mimeType?: string };
type Picker = {
  getDocumentAsync: (o: Record<string, unknown>) => Promise<{ canceled: boolean; assets?: Asset[] }>;
};
type Fs = { File: new (uri: string) => { arrayBuffer: () => Promise<ArrayBuffer> } };

let picker: Picker | null = null;
let fs: Fs | null = null;
let sonde = false;

/**
 * **Chargement paresseux, comme `rib-tokenise`.** `expo-document-picker` est un
 * module NATIF : l'importer en tête de fichier ferait tomber l'écran au montage
 * sur un client qui ne l'embarque pas. *Un module absent doit faire répondre
 * « pas ici », jamais planter.*
 */
function charger(): boolean {
  if (sonde) return picker !== null && fs !== null;
  sonde = true;
  try {
    picker = require('expo-document-picker') as Picker;
    fs = require('expo-file-system') as Fs;
  } catch {
    picker = null;
    fs = null;
  }
  return picker !== null && fs !== null;
}

/** L'import d'un PDF est-il possible sur cet appareil ? */
export function lImportDeRibEstPossible(): boolean {
  return charger();
}

/**
 * Ouvrir le sélecteur, lire le fichier, en extraire ce qu'on peut.
 *
 * ⚠️ **Le type est contrôlé DEUX fois** : par le sélecteur (`type:
 * 'application/pdf'`, qui filtre la liste) et à la lecture du `mimeType`
 * retourné. *Un filtre d'interface est une commodité, pas une garantie* — sur
 * Android, certains fournisseurs de documents le respectent mal.
 */
export async function choisirUnRibPdf(): Promise<PdfChoisi> {
  if (!charger() || picker === null || fs === null) return { ok: false, cle: 'indisponible' };

  let asset: Asset;
  try {
    const reponse = await picker.getDocumentAsync({
      type: 'application/pdf',
      // Nécessaire pour que le fichier soit lisible par `File` juste après.
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (reponse.canceled) return { ok: false, cle: 'annule' };
    const premier = reponse.assets?.[0];
    if (premier === undefined) return { ok: false, cle: 'annule' };
    asset = premier;
  } catch {
    return { ok: false, cle: 'lecture' };
  }

  const type = asset.mimeType ?? '';
  if (type.length > 0 && !type.includes('pdf')) return { ok: false, cle: 'type' };
  if ((asset.size ?? 0) > TAILLE_MAXIMALE_OCTETS) return { ok: false, cle: 'taille' };

  try {
    const octets = new Uint8Array(await new fs.File(asset.uri).arrayBuffer());
    // ⛔ Le garde-fou de taille survit à un `size` absent : certains
    // fournisseurs Android ne le renseignent pas, et *une limite qu'on ne peut
    // pas appliquer n'est pas une limite.*
    if (octets.byteLength > TAILLE_MAXIMALE_OCTETS) return { ok: false, cle: 'taille' };
    // Un PDF commence par `%PDF`. Un fichier renommé ne passe pas.
    if (octets.byteLength < 5 || String.fromCharCode(...octets.subarray(0, 4)) !== '%PDF') {
      return { ok: false, cle: 'type' };
    }
    return { ok: true, nom: asset.name, extrait: extraireLeRib(octets) };
  } catch {
    return { ok: false, cle: 'lecture' };
  }
}
