/**
 * extraction-du-rib.ts — LIRE UN RIB EN PDF, SUR L'APPAREIL (R78.1).
 * ====================================================================
 * **Ce que R77.10 déclarait bloqué, et pourquoi ça ne l'est plus.**
 *
 * L'import d'un RIB était refusé pour une raison juste : *extraire un IBAN
 * demande d'ouvrir le document, et l'envoyer au serveur de Yamba défait toute
 * l'architecture de R77.9* — où le serveur ne reçoit jamais de coordonnées
 * bancaires. La troisième voie existe, et c'est celle-ci : **tout se passe sur
 * l'appareil.**
 *
 * ```
 *   le PDF ──▶ ces lignes ──IBAN──▶ SDK Stripe ──▶ api.stripe.com
 *   (jamais envoyé)                                       │
 *                                     serveur Yamba ◀──jeton
 * ```
 *
 * ⛔ **Le document ne quitte pas le téléphone. Il n'est pas écrit sur le
 * disque de l'app, pas journalisé, et son contenu meurt avec l'écran.**
 *
 * ── CE QUE CE MODULE EST, ET CE QU'IL N'EST PAS ────────────────────────────
 * C'est un **lecteur best-effort**, et il est écrit pour le dire. Un RIB
 * scanné est une IMAGE : il n'y a aucun texte à y trouver, et ce module rend
 * alors `null` partout. *Un extracteur qui invente une valeur quand il n'en
 * trouve pas est pire qu'un extracteur absent* — c'est pourquoi rien n'est
 * deviné, et pourquoi la maquette affiche « Informations extraites · à
 * vérifier » : **le membre valide, toujours.**
 *
 * ⚠️ **Et l'IBAN trouvé est VALIDÉ avant d'être proposé** (`refusDeLIban`,
 * clé mod-97) : un nombre à seize chiffres aperçu dans un PDF n'est pas un
 * IBAN, et le proposer ferait perdre plus de temps que de ne rien proposer.
 *
 * ── POURQUOI C'EST PUR ─────────────────────────────────────────────────────
 * Zéro import de React, zéro accès au système de fichiers : l'appelant lit les
 * octets, ce module les lit. *Une règle qu'on veut tester SORT de l'écran*
 * (A223) — et celle-ci se teste sur de VRAIS octets de PDF, construits dans la
 * fiche.
 */
import { unzlibSync } from 'fflate';

import { normaliserLIban, refusDeLIban } from './iban';

export type RibExtrait = {
  titulaire: string | null;
  iban: string | null;
  /**
   * Trouvé et rendu pour que le membre le VOIE, jamais envoyé : la
   * tokenisation n'en veut pas (R77.9). Il sert à reconnaître son relevé.
   */
  bic: string | null;
};

/** Ce qu'on rend quand il n'y a rien à lire. *Un vide n'est pas une erreur.* */
export const RIEN_EXTRAIT: RibExtrait = { titulaire: null, iban: null, bic: null };

/**
 * Les mots qui précèdent un titulaire, dans les deux langues du produit et
 * dans les formes qu'emploient les banques. **Minuscules** : la comparaison
 * se fait sur un texte abaissé.
 */
const AVANT_LE_TITULAIRE = [
  'titulaire du compte',
  'titulaire',
  'intitule du compte',
  'intitulé du compte',
  'account holder',
  'account name',
];

/** `0x28` = `(`, `0x5C` = `\`, `0x29` = `)`. Les bornes d'une chaîne PDF. */
const PARENTHESE_OUVRANTE = 0x28;
const PARENTHESE_FERMANTE = 0x29;
const ANTISLASH = 0x5c;

const texteDe = (octets: Uint8Array): string => {
  let out = '';
  for (let i = 0; i < octets.length; i += 1) out += String.fromCharCode(octets[i]);
  return out;
};

/**
 * Les flux d'un PDF, décompressés quand il le faut.
 *
 * ⛔ **On ne « parse » pas un PDF ici, et c'est délibéré.** Un analyseur
 * complet (table des objets, références croisées, filtres en cascade) serait
 * des milliers de lignes pour un gain nul : *ce qu'on cherche est du TEXTE, et
 * le texte d'un PDF vit dans ses flux de contenu.* On les prend tous, on
 * décompresse ce qui l'est, et on laisse tomber le reste sans bruit.
 */
function fluxDuPdf(octets: Uint8Array): string[] {
  const brut = texteDe(octets);
  const flux: string[] = [];
  let depuis = 0;
  for (;;) {
    const debut = brut.indexOf('stream', depuis);
    if (debut === -1) break;
    const fin = brut.indexOf('endstream', debut);
    if (fin === -1) break;
    // L'en-tête du flux : le dictionnaire qui le précède dit s'il est compressé.
    const entete = brut.slice(Math.max(0, debut - 400), debut);
    // `stream` est suivi de CRLF ou LF, jamais d'autre chose.
    let d = debut + 'stream'.length;
    if (brut.charCodeAt(d) === 13) d += 1;
    if (brut.charCodeAt(d) === 10) d += 1;
    const corps = octets.subarray(d, fin);
    if (/\/Fl(ate)?Decode/.test(entete)) {
      try {
        flux.push(texteDe(unzlibSync(corps)));
      } catch {
        // Un flux illisible n'arrête rien : les autres peuvent porter le texte.
      }
    } else if (!/\/DCTDecode|\/JPXDecode|\/CCITTFaxDecode/.test(entete)) {
      // Les flux d'IMAGE sont écartés : les décoder ne rendrait aucun texte.
      flux.push(texteDe(corps));
    }
    depuis = fin + 'endstream'.length;
  }
  return flux;
}

/**
 * Le texte montré par un flux de contenu.
 *
 * Les opérateurs qui AFFICHENT du texte prennent leur argument entre
 * parenthèses — `(Bonjour) Tj` — ou dans un tableau — `[(Bon) -20 (jour)] TJ`.
 * On ramasse donc **toutes les chaînes entre parenthèses**, en respectant
 * l'échappement et l'imbrication, et on les joint par une espace.
 *
 * ⚠️ **Joindre par une ESPACE et non rien** : un `TJ` découpe un mot en
 * morceaux pour gérer l'approche, et recoller sans séparateur fabriquerait des
 * mots qui n'existent pas. L'espace en trop est sans conséquence ici — on
 * cherche des motifs, pas une mise en page.
 */
function chainesDuFlux(flux: string): string {
  const morceaux: string[] = [];
  let i = 0;
  while (i < flux.length) {
    if (flux.charCodeAt(i) !== PARENTHESE_OUVRANTE) {
      i += 1;
      continue;
    }
    let profondeur = 1;
    let mot = '';
    i += 1;
    while (i < flux.length && profondeur > 0) {
      const c = flux.charCodeAt(i);
      if (c === ANTISLASH) {
        // Une séquence d'échappement : on prend le caractère suivant tel quel.
        mot += flux[i + 1] ?? '';
        i += 2;
        continue;
      }
      if (c === PARENTHESE_OUVRANTE) profondeur += 1;
      if (c === PARENTHESE_FERMANTE) {
        profondeur -= 1;
        if (profondeur === 0) {
          i += 1;
          break;
        }
      }
      mot += flux[i];
      i += 1;
    }
    if (mot.length > 0) morceaux.push(mot);
  }
  return morceaux.join(' ');
}

/** Le texte d'un PDF, tous flux confondus. Vide si rien n'est lisible. */
export function texteDuPdf(octets: Uint8Array): string {
  return fluxDuPdf(octets).map(chainesDuFlux).join('\n');
}

/**
 * Le premier IBAN **valide** du texte.
 *
 * ⛔ **Valide, pas « qui y ressemble ».** Un PDF de banque contient des numéros
 * de client, des références de virement, des codes guichet — tous des suites
 * de lettres et de chiffres. Seule la clé mod-97 distingue l'IBAN du reste, et
 * c'est elle qui décide (`refusDeLIban`).
 */
export function ibanDuTexte(texte: string): string | null {
  // Deux lettres, deux chiffres, puis jusqu'à 30 caractères, espaces tolérés.
  const motif = /\b[A-Za-z]{2}\d{2}(?:[ ]?[A-Za-z0-9]){10,30}\b/g;
  for (const trouve of texte.matchAll(motif)) {
    const candidat = normaliserLIban(trouve[0]);
    if (refusDeLIban(candidat) === null) return candidat;
  }
  return null;
}

/**
 * Le BIC du texte, s'il y en a un.
 *
 * ⚠️ **Il est cherché APRÈS le mot « BIC » ou « SWIFT »**, et non n'importe où :
 * le motif d'un BIC (8 ou 11 caractères alphanumériques majuscules) attrape
 * aussi des références internes. *Un motif trop large trouve toujours quelque
 * chose, et ce quelque chose est faux.*
 */
export function bicDuTexte(texte: string): string | null {
  const m = /\b(?:BIC|SWIFT)[^A-Z0-9]{0,12}([A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/.exec(
    texte.toUpperCase()
  );
  return m ? m[1] : null;
}

/**
 * Le titulaire : ce qui suit l'un des libellés connus, sur la même ligne.
 *
 * ⚠️ **Au plus 60 caractères et au moins deux**, sans chiffre : un découpage
 * malheureux donnerait sinon la moitié du document. *Mieux vaut ne rien
 * proposer qu'un champ qu'il faudra vider.*
 */
export function titulaireDuTexte(texte: string): string | null {
  const abaisse = texte.toLowerCase();
  for (const libelle of AVANT_LE_TITULAIRE) {
    const i = abaisse.indexOf(libelle);
    if (i === -1) continue;
    /**
     * ⛔ **LE PREMIER LIBELLÉ QUI MATCHE DÉCIDE, MÊME S'IL REND `null`.**
     *
     * Trouvé par la fiche : sur « Titulaire du compte : A », le libellé long
     * matchait, rendait « A », trop court — et la boucle **continuait** vers
     * le libellé court « titulaire », qui re-matchait **la même occurrence** et
     * rendait « du compte : A ». Un mot de liaison promu en nom de personne.
     *
     * > *Une liste ordonnée du plus précis au plus général ne protège de rien
     * > si l'échec du précis fait retomber sur le général au même endroit.*
     *
     * La liste est donc une liste de PRIORITÉ, pas une liste de tentatives :
     * le plus précis répond, et sa réponse peut être « rien ».
     */
    const suite = texte
      .slice(i + libelle.length, i + libelle.length + 80)
      .replace(/^[\s:·.\-–—]+/, '');
    const nom = suite.split(/[\n\r]|\s{3,}/)[0]?.trim() ?? '';
    return nom.length >= 2 && nom.length <= 60 && !/\d/.test(nom) ? nom : null;
  }
  return null;
}

/**
 * Lire un RIB. **Rien n'est deviné** : chaque champ absent reste `null`, et le
 * membre complète.
 */
export function extraireLeRib(octets: Uint8Array): RibExtrait {
  const texte = texteDuPdf(octets);
  if (texte.length === 0) return RIEN_EXTRAIT;
  return {
    titulaire: titulaireDuTexte(texte),
    iban: ibanDuTexte(texte),
    bic: bicDuTexte(texte),
  };
}
