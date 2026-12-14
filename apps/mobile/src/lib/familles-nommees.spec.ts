/**
 * familles-nommees.spec.ts — R41.2 : le bloc nomme le Voyageur, sur les DEUX fronts.
 * ==================================================================================
 * « Le Voyageur choisit ce qu'il accepte de transporter » est une généralité sur
 * le fonctionnement du produit. L'Expéditeur, lui, veut savoir **ce que CETTE
 * personne accepte** : le bloc dit désormais « [Prénom] accepte de transporter : »
 * et « [Prénom] refuse de transporter : ».
 *
 * ── CE QUE CETTE FICHE GARDE, ET POURQUOI ──────────────────────────────────
 * ① les deux copies de la règle de repli sont identiques **à l'octet** ;
 * ② les phrases sont **mot pour mot** les mêmes des deux côtés ;
 * ③ elles **nomment** le Voyageur (le paramètre est présent, dans les deux langues) ;
 * ④ le prénom n'est **pas** reformaté à l'affichage — *c'est une DÉCISION* (D172).
 *
 * Le ④ mérite son mot : la demande R41.2 réclamait « le prénom suit l'utilitaire
 * de formatage partagé (R07.5) ». **D172 a tranché que cet utilitaire s'applique
 * à la FRONTIÈRE D'ÉCRITURE, pas à l'affichage** — `.firstName` est lu **487
 * fois dans 196 fichiers**, et le mettre en forme au 488ᵉ site est exactement ce
 * que la décision refuse. *Une donnée correcte rend corrects les consommateurs
 * qu'on n'a pas recensés.* La fiche garde donc l'ABSENCE de formatage ici.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const dico = (chemin: string) => JSON.parse(lire(chemin)) as Record<string, never>;

describe('① la règle de repli est DUPLIQUÉE À L\'OCTET PRÈS', () => {
  it('les deux copies sont rigoureusement identiques', () => {
    const duTel = lire(resolve(MOBILE, 'src/lib/familles-affichees.ts'));
    const duSite = lire(resolve(WEB, 'src/lib/familles-affichees.ts'));
    expect(duTel.length).toBeGreaterThan(500);
    expect(duTel).toBe(duSite);
  });

  it('et elle reste PURE : aucun import', () => {
    const src = lire(resolve(MOBILE, 'src/lib/familles-affichees.ts'));
    expect(src).not.toMatch(/^\s*import\s/m);
  });
});

describe('② les phrases sont MOT POUR MOT les mêmes des deux côtés', () => {
  const PAIRES: ReadonlyArray<readonly [string, string]> = [
    ['familyHint', 'hint'],
    ['familyRefusedToggle', 'refusedToggle'],
    ['familyMoreToggle', 'moreToggle'],
    ['familyLessToggle', 'lessToggle'],
  ];

  it.each(['fr', 'en'])('%s — les quatre libellés coïncident', (locale) => {
    const tel = dico(resolve(MOBILE, `messages/${locale}/booking.json`)) as unknown as {
      parcel: Record<string, string>;
    };
    const site = dico(resolve(WEB, `messages/${locale}/booking.json`)) as unknown as {
      step1: { family: Record<string, string> };
    };
    for (const [cleTel, cleSite] of PAIRES) {
      expect(typeof tel.parcel[cleTel]).toBe('string');
      expect(tel.parcel[cleTel]).toBe(site.step1.family[cleSite]);
    }
  });
});

describe('③ le bloc NOMME le Voyageur', () => {
  it.each(['fr', 'en'])('%s — les deux phrases portent le prénom', (locale) => {
    const site = dico(resolve(WEB, `messages/${locale}/booking.json`)) as unknown as {
      step1: { family: Record<string, string> };
    };
    for (const cle of ['hint', 'refusedToggle']) {
      expect(site.step1.family[cle]).toContain('{carrierFirstName}');
    }
    // et la généralité d'avant a disparu
    expect(site.step1.family.hint.toLowerCase()).not.toMatch(/le voyageur choisit|the traveler chooses/);
  });

  /** Le repli DIT COMBIEN il cache, et s'accorde — dans les deux langues. */
  it.each(['fr', 'en'])('%s — le repli annonce un nombre, au pluriel géré', (locale) => {
    const site = dico(resolve(WEB, `messages/${locale}/booking.json`)) as unknown as {
      step1: { family: Record<string, string> };
    };
    expect(site.step1.family.moreToggle).toMatch(/plural/);
    expect(site.step1.family.moreToggle).toMatch(/=1/);
  });
});

describe('④ le prénom n\'est PAS reformaté à l\'affichage — D172', () => {
  const ECRANS = [
    resolve(MOBILE, 'src/app/booking/parcel.tsx'),
    resolve(WEB, 'src/components/booking/steps/StepParcel.tsx'),
  ];

  it.each(ECRANS)('%s ne met pas le nom en forme', (chemin) => {
    const src = lire(chemin)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(src).not.toMatch(/nomMisEnForme|nomPublicMisEnForme|nomCompletMisEnForme/);
  });
});
