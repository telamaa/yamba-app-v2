/**
 * refus-nommes-des-deux-cotes.spec.ts — un refus du contrat se NOMME sur les deux fronts (D244 3B)
 * =================================================================================================
 * Règle non négociable du dépôt : *un refus métier porte un `details.code`, et
 * ce code ATTEINT le client en production*. Les deux fronts tiennent chacun une
 * **liste blanche** des codes qu'ils savent nommer, et retombent sur un message
 * générique pour le reste. Ce sont donc **deux copies de plus** de la liste
 * fermée du contrat — rien ne les confrontait, et la fiche de D244 a trouvé le
 * défaut qu'on pouvait prédire :
 *
 * **`ACCOUNT_DELETED` était TRADUIT sur le site depuis A179 et absent de sa
 * liste blanche.** Le serveur l'envoyait, la phrase existait, relue et
 * versionnée — et elle ne pouvait pas s'afficher. *Un husk à l'envers : non pas
 * un texte qui décrit un montage disparu, mais un texte parfait rendu
 * inatteignable par une liste.*
 *
 * On lit les fichiers plutôt que de les importer : *un `import` à travers une
 * frontière de projet est une dépendance de BUILD* (D93).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { BOOKING_REQUEST_ERROR_CODES } from '@packages/api-contracts';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');

/** Les chaînes d'une liste blanche `KNOWN_CODES`, lues dans une source. */
function listeBlanche(source: string): string[] {
  const debut = source.indexOf('KNOWN_CODES = new Set([');
  expect(debut).toBeGreaterThanOrEqual(0); // sans la garde, la tranche serait vide (D98)
  const fin = source.indexOf(']);', debut);
  expect(fin).toBeGreaterThan(debut);
  return [...source.slice(debut, fin).matchAll(/["']([A-Z_]+)["']/g)].map((m) => m[1]);
}

const FRONTS = {
  site: join(WEB, 'src/components/booking/useBookingCheckout.ts'),
  telephone: join(MOBILE, 'src/app/booking/payment/index.tsx'),
} as const;

/**
 * Les codes du contrat qu'un front peut ne PAS nommer, avec leur raison.
 *
 * Vide aujourd'hui, et c'est volontaire : la liste existe pour que l'exception
 * future porte une raison écrite plutôt que d'être un oubli silencieux —
 * *une exception sans raison est une omission déguisée* (A224 lot 5).
 */
const EXCEPTIONS: Record<keyof typeof FRONTS, Record<string, string>> = {
  site: {},
  telephone: {},
};

describe('D244 3B — les deux fronts nomment TOUS les refus du contrat', () => {
  it('la fiche a bien lu les deux listes', () => {
    for (const chemin of Object.values(FRONTS)) {
      expect(listeBlanche(lire(chemin)).length).toBeGreaterThan(8);
    }
    expect(BOOKING_REQUEST_ERROR_CODES.length).toBeGreaterThanOrEqual(12);
  });

  it.each(Object.entries(FRONTS))('%s : aucun code du contrat ne retombe sur le message générique', (front, chemin) => {
    const connus = new Set(listeBlanche(lire(chemin)));
    const exceptions = EXCEPTIONS[front as keyof typeof FRONTS];
    const oublies = BOOKING_REQUEST_ERROR_CODES.filter((code) => !connus.has(code) && !exceptions[code]);
    expect(oublies).toEqual([]);
  });

  it('et toute exception porte une raison de plus de vingt caractères', () => {
    for (const parFront of Object.values(EXCEPTIONS)) {
      for (const [code, raison] of Object.entries(parFront)) {
        expect(BOOKING_REQUEST_ERROR_CODES as readonly string[]).toContain(code);
        expect(raison.length).toBeGreaterThan(20);
      }
    }
  });
});

describe('D244 / BLO-02 — le refus du blocage se dit sans nommer personne', () => {
  const dictionnaire = (chemin: string) => JSON.parse(lire(chemin)) as Record<string, never>;

  const PHRASES = [
    { chemin: join(WEB, 'messages/fr/booking.json'), cle: ['step4', 'errors', 'BLOCKED'] },
    { chemin: join(WEB, 'messages/en/booking.json'), cle: ['step4', 'errors', 'BLOCKED'] },
    { chemin: join(MOBILE, 'messages/fr/booking.json'), cle: ['payment', 'errors', 'BLOCKED'] },
    { chemin: join(MOBILE, 'messages/en/booking.json'), cle: ['payment', 'errors', 'BLOCKED'] },
  ];

  it('la phrase existe dans les quatre dictionnaires', () => {
    for (const { chemin, cle } of PHRASES) {
      const texte = cle.reduce<unknown>((n, k) => (n as Record<string, unknown>)[k], dictionnaire(chemin));
      expect(typeof texte).toBe('string');
      expect((texte as string).length).toBeGreaterThan(20);
    }
  });

  it('elle ne dit JAMAIS qui a bloqué qui', () => {
    /**
     * *Dire à quelqu'un qu'il a été bloqué transforme une mise à distance en
     * motif de représailles* (doctrine SIG-04). La phrase dit ce qui n'est pas
     * possible et se taît sur la raison — ce qui est la seule façon de servir
     * le MÊME texte aux deux côtés.
     */
    for (const { chemin, cle } of PHRASES) {
      const texte = cle.reduce<unknown>((n, k) => (n as Record<string, unknown>)[k], dictionnaire(chemin)) as string;
      expect(texte).not.toMatch(/bloqu|block/i);
    }
  });

  it('et elle rassure sur l’argent, comme ses voisines', () => {
    // Les refus de cette étape disent tous que rien n'a été débité : un refus
    // qui se taît sur l'argent fait vérifier son relevé bancaire.
    for (const { chemin, cle } of PHRASES) {
      const texte = cle.reduce<unknown>((n, k) => (n as Record<string, unknown>)[k], dictionnaire(chemin)) as string;
      expect(texte).toMatch(/débité|charged/i);
    }
  });
});
