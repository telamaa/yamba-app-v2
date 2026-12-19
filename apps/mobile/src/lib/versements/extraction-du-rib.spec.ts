import { zlibSync } from 'fflate';

import {
  bicDuTexte,
  extraireLeRib,
  ibanDuTexte,
  RIEN_EXTRAIT,
  texteDuPdf,
  titulaireDuTexte,
} from './extraction-du-rib';

/**
 * extraction-du-rib.spec.ts — LIRE UN VRAI PDF, PAS UNE IDÉE DE PDF (R78.1).
 * ============================================================================
 * **Ces fiches construisent de VRAIS octets de PDF** — en-tête, objets, flux
 * compressé par `zlibSync` — et les redonnent à l'extracteur. *Un jeu d'essai
 * qui invente sa forme teste sa propre forme* : une fiche qui appellerait
 * `texteDuPdf('(Bonjour) Tj')` prouverait que le code sait lire ce que la
 * fiche a écrit, et rien d'autre.
 *
 * ── CE QUI EST ÉPINGLÉ, ET POURQUOI ────────────────────────────────────────
 * ① un flux **compressé** se lit (c'est le cas réel : les banques compressent) ;
 * ② un flux **non compressé** se lit aussi ;
 * ③ une **image** ne rend rien — un RIB scanné n'a pas de texte, et il ne faut
 *    surtout pas prétendre le contraire ;
 * ④ un IBAN **invalide** n'est pas proposé — la clé mod-97 tranche ;
 * ⑤ rien n'est **deviné** : chaque champ absent reste `null`.
 */
const encodeur = new TextEncoder();

/** Construit un PDF minimal dont le flux de contenu porte `texte`. */
function pdfAvec(texte: string, options: { compresse?: boolean; filtre?: string } = {}): Uint8Array {
  const { compresse = true, filtre } = options;
  const contenu = encodeur.encode(`BT /F1 12 Tf (${texte}) Tj ET`);
  const corps = compresse ? zlibSync(contenu) : contenu;
  const nomDuFiltre = filtre ?? (compresse ? '/FlateDecode' : null);
  const tete = encodeur.encode(
    `%PDF-1.4\n1 0 obj\n<< /Length ${corps.length}${nomDuFiltre ? ` /Filter ${nomDuFiltre}` : ''} >>\nstream\n`
  );
  const queue = encodeur.encode('\nendstream\nendobj\n%%EOF\n');
  const out = new Uint8Array(tete.length + corps.length + queue.length);
  out.set(tete, 0);
  out.set(corps, tete.length);
  out.set(queue, tete.length + corps.length);
  return out;
}

/** Un IBAN français valide — clé vérifiée, pas inventée. */
const IBAN_VALIDE = 'FR7630006000011234567890189';

describe('① le texte d’un PDF se lit, compressé ou non', () => {
  it('un flux FlateDecode est décompressé', () => {
    expect(texteDuPdf(pdfAvec('Titulaire du compte : Camille Exemple'))).toContain('Camille Exemple');
  });

  it('un flux non compressé se lit tel quel', () => {
    expect(texteDuPdf(pdfAvec('IBAN FR76', { compresse: false }))).toContain('IBAN FR76');
  });

  /**
   * ⛔ **UN RIB SCANNÉ EST UNE IMAGE, ET IL N'Y A RIEN À Y LIRE.**
   *
   * C'est le cas qu'on a le plus envie d'oublier, et c'est le plus fréquent
   * chez qui photographie son relevé. *Un extracteur qui invente une valeur
   * quand il n'en trouve pas est pire qu'un extracteur absent* — ici il rend
   * un texte vide, et l'écran laisse le membre saisir.
   */
  it('⛔ un flux d’IMAGE ne rend aucun texte, et n’essaie pas', () => {
    const image = pdfAvec('ceci est un JPEG, pas du texte', { compresse: false, filtre: '/DCTDecode' });
    expect(texteDuPdf(image)).toBe('');
    expect(extraireLeRib(image)).toEqual(RIEN_EXTRAIT);
  });

  /** *Un balayage qui ne balaie rien est vert pour la pire des raisons.* */
  it('et un PDF sans flux du tout ne fait pas tomber le lecteur', () => {
    expect(texteDuPdf(encodeur.encode('%PDF-1.4\n%%EOF\n'))).toBe('');
    expect(extraireLeRib(encodeur.encode(''))).toEqual(RIEN_EXTRAIT);
  });

  /**
   * ⛔ **UN FLUX ILLISIBLE N'ARRÊTE PAS LES AUTRES.** Un PDF réel porte des
   * polices, des métadonnées, des flux dont on ne sait rien faire : si le
   * premier qui échoue interrompait la lecture, le texte juste après serait
   * perdu. *Une boucle qui s'arrête au premier obstacle n'a lu que le début.*
   */
  it('⛔ un flux corrompu est ignoré, et le suivant est lu', () => {
    const bon = pdfAvec(`IBAN ${IBAN_VALIDE}`);
    const casse = encodeur.encode(
      '%PDF-1.4\n9 0 obj\n<< /Filter /FlateDecode >>\nstream\nnimporte quoi\nendstream\nendobj\n'
    );
    const ensemble = new Uint8Array(casse.length + bon.length);
    ensemble.set(casse, 0);
    ensemble.set(bon, casse.length);
    expect(ibanDuTexte(texteDuPdf(ensemble))).toBe(IBAN_VALIDE);
  });
});

describe('② un IBAN n’est proposé que s’il est VALIDE', () => {
  /**
   * ⛔ Un PDF de banque est plein de suites alphanumériques : numéro de
   * client, référence de virement, code guichet. **Seule la clé mod-97
   * distingue l'IBAN du reste**, et c'est elle qui décide.
   */
  it('⛔ un faux IBAN de la bonne FORME n’est pas proposé', () => {
    // Même longueur, même allure, clé fausse (deux chiffres intervertis).
    expect(ibanDuTexte('IBAN FR7360006000011234567890189')).toBeNull();
  });

  it('le vrai est trouvé, espaces compris, et rendu normalisé', () => {
    expect(ibanDuTexte('IBAN : FR76 3000 6000 0112 3456 7890 189')).toBe(IBAN_VALIDE);
  });

  it('et le premier VALIDE l’emporte sur un faux qui le précède', () => {
    expect(ibanDuTexte(`Ref FR0000000000000000000000000 puis ${IBAN_VALIDE}`)).toBe(IBAN_VALIDE);
  });
});

describe('③ le BIC se cherche APRÈS son libellé', () => {
  /**
   * ⚠️ *Un motif trop large trouve toujours quelque chose, et ce quelque chose
   * est faux.* Le motif d'un BIC attrape aussi « AGENCEFR », « VIREMENTX ».
   */
  it('⛔ une suite qui ressemble à un BIC mais n’en est pas annoncée est ignorée', () => {
    expect(bicDuTexte('Agence AGENCEFR 00123')).toBeNull();
  });

  it('annoncé, il est pris — 8 ou 11 caractères', () => {
    expect(bicDuTexte('BIC : AGRIFRPP882')).toBe('AGRIFRPP882');
    expect(bicDuTexte('SWIFT BNPAFRPP')).toBe('BNPAFRPP');
  });
});

describe('④ le titulaire, ou rien', () => {
  it('se lit après l’un des libellés connus, dans les deux langues', () => {
    expect(titulaireDuTexte('Titulaire du compte : Camille Exemple')).toBe('Camille Exemple');
    expect(titulaireDuTexte('Account holder   Jane Doe')).toBe('Jane Doe');
  });

  /**
   * ⛔ *Mieux vaut ne rien proposer qu'un champ qu'il faudra vider.* Un
   * découpage malheureux donnerait la moitié du document, ou un numéro.
   */
  it('⛔ rien n’est proposé si ce qui suit ne ressemble pas à un nom', () => {
    expect(titulaireDuTexte('Titulaire du compte : 00012345678')).toBeNull();
    expect(titulaireDuTexte('Titulaire du compte : A')).toBeNull();
    expect(titulaireDuTexte('Relevé bancaire du mois')).toBeNull();
  });
});

describe('⑤ bout en bout, sur de vrais octets', () => {
  it('un RIB complet rend ses trois champs', () => {
    const pdf = pdfAvec(
      `RELEVE D IDENTITE BANCAIRE   Titulaire du compte : Camille Exemple   IBAN ${IBAN_VALIDE}   BIC : AGRIFRPP882`
    );
    expect(extraireLeRib(pdf)).toEqual({
      titulaire: 'Camille Exemple',
      iban: IBAN_VALIDE,
      bic: 'AGRIFRPP882',
    });
  });

  /**
   * ⛔ **ET UN DOCUMENT PARTIEL REND CE QU'IL A, PAS PLUS.** C'est le cœur de
   * la promesse faite à l'écran — *« Informations extraites · à vérifier »* :
   * ce qui manque reste vide, et le membre le remplit.
   */
  it('⛔ un document partiel laisse les champs absents à null', () => {
    expect(extraireLeRib(pdfAvec(`IBAN ${IBAN_VALIDE}`))).toEqual({
      titulaire: null,
      iban: IBAN_VALIDE,
      bic: null,
    });
  });
});
