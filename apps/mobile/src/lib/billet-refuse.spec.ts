/**
 * billet-refuse.spec.ts — un refus dit pourquoi, et il le dit DANS LES DEUX LANGUES (D129).
 * ==========================================================================================
 * Ce que ces fiches tiennent :
 *   ① les quatre codes recopiés dans l'app sont ceux du contrat Zod (A223 :
 *     le mobile ne peut pas IMPORTER le contrat dans un écran — zod est hors
 *     du bundle Metro — donc il recopie, et la fiche confronte la copie) ;
 *   ② la clé CALCULÉE `ticket.rejection.${code}` existe dans les DEUX
 *     dictionnaires. C'est l'angle mort de D83 2A : ni `tsc` (un gabarit se
 *     type toujours), ni le contrôle i18n de la CI (il compare FR et EN
 *     ENTRE EUX, donc deux absences se répondent), ni le harnais (aucun
 *     rendu) ne la voient. Une clé manquante ferait lire le CHEMIN de la clé
 *     au Voyageur ;
 *   ③ l'écran se décide sur l'ÉTAT et se formule sur le MOTIF — un refus
 *     sans motif reste un refus ;
 *   ④ la phrase de conséquence dit vrai : le trajet RESTE en ligne.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { TicketRejectionReasonSchema } from '@packages/api-contracts';

import { MOTIFS_DE_REFUS } from '@/lib/mes-trajets';

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const dictionnaire = (langue: 'fr' | 'en') =>
  JSON.parse(lire(`messages/${langue}/myTrips.json`)) as Record<string, Record<string, unknown>>;

describe('D129 ① — les codes recopiés sont ceux du contrat', () => {
  it('quatre motifs, les mêmes que le serveur écrit', () => {
    expect([...MOTIFS_DE_REFUS]).toEqual([...TicketRejectionReasonSchema.options]);
  });
});

describe('D129 ② — la clé calculée existe dans les deux dictionnaires', () => {
  const langues: ('fr' | 'en')[] = ['fr', 'en'];

  it.each(langues)('%s : une phrase par motif, et la phrase de repli', (langue) => {
    const ticket = dictionnaire(langue).ticket as Record<string, unknown>;
    const rejection = ticket.rejection as Record<string, string>;
    for (const code of MOTIFS_DE_REFUS) {
      expect(typeof rejection[code]).toBe('string');
      expect(rejection[code].length).toBeGreaterThan(20);
      // Une phrase, pas une étiquette : elle dit quoi REFAIRE.
      expect(rejection[code]).toMatch(/[.!]$/);
    }
    expect(Object.keys(rejection).sort()).toEqual([...MOTIFS_DE_REFUS].sort());
    expect(typeof ticket.rejectionUnknown).toBe('string');
    expect((ticket.rejectionUnknown as string).length).toBeGreaterThan(20);
  });

  it('aucune phrase n’est restée dans l’autre langue', () => {
    // Le contrôle i18n de la CI compare les deux dictionnaires ENTRE EUX :
    // une chaîne française recopiée telle quelle en anglais lui est
    // invisible. Ici elle rougit.
    const fr = dictionnaire('fr').ticket as Record<string, unknown>;
    const en = dictionnaire('en').ticket as Record<string, unknown>;
    const frR = fr.rejection as Record<string, string>;
    const enR = en.rejection as Record<string, string>;
    for (const code of MOTIFS_DE_REFUS) expect(enR[code]).not.toBe(frR[code]);
    for (const cle of ['refusedTitle', 'rejectionUnknown', 'consequence', 'resubmit']) {
      expect(en[cle]).not.toBe(fr[cle]);
    }
  });

  it('`SUSPICIOUS` reste VAGUE, et c’est une décision (D129 1C)', () => {
    // On n'apprend pas à un fraudeur ce qui l'a trahi. Les trois autres
    // motifs disent quoi refaire ; celui-ci renvoie au support. Épinglé pour
    // que personne ne « précise » cette phrase en croyant bien faire.
    const fr = (dictionnaire('fr').ticket as Record<string, Record<string, string>>).rejection;
    const en = (dictionnaire('en').ticket as Record<string, Record<string, string>>).rejection;
    expect(fr.SUSPICIOUS).not.toMatch(/fraude|falsifi|faux|suspect/i);
    expect(en.SUSPICIOUS).not.toMatch(/fraud|forged|fake|suspicious/i);
    expect(fr.SUSPICIOUS).toMatch(/écris-nous|support/i);
    expect(en.SUSPICIOUS).toMatch(/write to us|support/i);
  });
});

describe('D129 ③ — l’écran décide sur l’état, formule sur le motif', () => {
  const ecran = () => lire('src/app/trips/mine.tsx');

  it('le bloc s’affiche sur l’ÉTAT du billet, jamais sur la présence d’un motif', () => {
    expect(ecran()).toContain("trajet.billet === 'REJECTED'");
  });

  it('la clé est calculée depuis le motif, avec son repli', () => {
    expect(ecran()).toContain('ticket.rejection.${trajet.motifDuRefus}');
    expect(ecran()).toContain("t('ticket.rejectionUnknown')");
  });

  it('le geste de sortie est NATIF, et il n’est pas un renvoi au site', () => {
    // Doctrine du 11/10 : aucun parcours ne se termine par « va sur le site ».
    const code = ecran();
    expect(code).toContain('redeposerLeBillet');
    expect(code).toContain('deposerLeBillet');
    expect(code).not.toMatch(/yamba\.(app|com)|openURL|WebBrowser/);
  });

  it('et le dépôt qui JETTE est celui qu’un geste demandé utilise', () => {
    // `attacherLeBillet` avale son échec (il suit une publication réussie) ;
    // ici l'échec doit se voir, donc c'est `deposerLeBillet` qui est appelé.
    expect(ecran()).not.toContain('attacherLeBillet');
    expect(lire('src/lib/api/publish.api.ts')).toContain('export async function deposerLeBillet');
  });
});

describe('D129 ④ — la phrase de conséquence dit vrai', () => {
  it('le trajet RESTE en ligne, et la phrase le dit', () => {
    // MESURÉ le 29/11 : un billet refusé fait perdre le badge public, 2 points
    // de pertinence (`feed-ranking.ts`) et le filtre « billet vérifié » de la
    // recherche — mais le trajet reste PUBLISHED et réservable. Régime ② des
    // fiches (D126) : la phrase est revue par un humain, elle vit ici.
    expect((dictionnaire('fr').ticket as Record<string, string>).consequence).toContain('reste en ligne');
    expect((dictionnaire('en').ticket as Record<string, string>).consequence).toContain('stays online');
  });

  it('elle ne promet pas une suppression ni une suspension', () => {
    for (const langue of ['fr', 'en'] as const) {
      const phrase = (dictionnaire(langue).ticket as Record<string, string>).consequence;
      expect(phrase).not.toMatch(/supprim|retir|suspend|removed|deleted|offline|hors ligne/i);
    }
  });
});
