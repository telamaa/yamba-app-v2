/**
 * suppression-de-compte.spec.ts — l'effacement est offert, et il est exact.
 * =========================================================================
 * Ce que ces fiches gardent : que les constantes RECOPIÉES du contrat ne dérivent pas,
 * qu'aucun identifiant technique n'atteigne le membre, et que l'écran existe vraiment
 * avec sa sortie (D104).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// L'alias du harnais ne mappe que l'INDEX du paquet (voir `alias.spec.ts`) — pas ses
// fichiers un par un. L'index réexporte `admin-privacy.schema`, donc c'est par là.
import { ERASURE_BLOCKERS, ERASURE_CONFIRMATION_WORD } from '@packages/api-contracts';

import {
  BLOQUEURS,
  confirmationCanonique,
  confirmationValide,
  ETAPES,
  etapeApresVerification,
  MOT_DE_CONFIRMATION,
  peutEffacer,
  trierLesBloqueurs,
} from './suppression-de-compte';

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

describe('les constantes recopiées du contrat', () => {
  /**
   * `tsconfig.json` (Metro) ne déclare pas `@packages/api-contracts` : un écran ne PEUT
   * pas importer le contrat. Les valeurs sont donc recopiées — et confrontées ici au
   * contrat réel, que `tsconfig.spec.json` ajoute exprès (A223).
   */
  it('le mot de confirmation est EXACTEMENT celui du serveur', () => {
    expect(MOT_DE_CONFIRMATION).toBe(ERASURE_CONFIRMATION_WORD);
  });

  it('la liste des motifs de refus est la même, dans le même ordre', () => {
    expect([...BLOQUEURS]).toEqual([...ERASURE_BLOCKERS]);
  });
});

describe('le mot de confirmation', () => {
  it('accepte la minuscule et les espaces — l’intention prime sur l’orthographe', () => {
    for (const saisie of ['SUPPRIMER', 'supprimer', '  Supprimer  ', 'sUpPrImEr']) {
      expect(confirmationValide(saisie)).toBe(true);
      expect(confirmationCanonique(saisie)).toBe(MOT_DE_CONFIRMATION);
    }
  });

  it('refuse tout le reste, y compris le mot anglais', () => {
    for (const saisie of ['', ' ', 'DELETE', 'SUPPRIME', 'SUPPRIMERR', 'oui']) {
      expect(confirmationValide(saisie)).toBe(false);
      expect(confirmationCanonique(saisie)).toBeNull();
    }
  });

  it('n’envoie JAMAIS la saisie brute : seule la forme canonique part', () => {
    // Le serveur attend un littéral ; lui transmettre « supprimer » serait un refus
    // 400 que le membre ne comprendrait pas, après avoir pourtant bien répondu.
    expect(confirmationCanonique('  supprimer ')).toBe('SUPPRIMER');
  });
});

describe('les motifs de refus', () => {
  it('un compte sans motif est effaçable', () => {
    expect(peutEffacer([])).toBe(true);
    expect(etapeApresVerification([])).toBe('confirmation');
  });

  it('un seul motif suffit à bloquer', () => {
    expect(peutEffacer(['ACTIVE_DEAL'])).toBe(false);
    expect(etapeApresVerification(['ACTIVE_DEAL'])).toBe('bloque');
  });

  it('un motif INCONNU est compté, jamais affiché', () => {
    // Montrer `MOTIF_FUTUR` au membre, c'est lui livrer un identifiant technique —
    // le défaut de D83. Mais le nier serait pire : l'écran doit pouvoir dire que le
    // compte n'est pas effaçable.
    const tries = trierLesBloqueurs(['ACTIVE_DEAL', 'MOTIF_FUTUR', 'PAYOUT_PENDING']);
    expect(tries.connus).toEqual(['ACTIVE_DEAL', 'PAYOUT_PENDING']);
    expect(tries.inconnus).toBe(1);
  });

  it('chaque motif connu a sa phrase, dans les DEUX langues', () => {
    for (const locale of ['fr', 'en']) {
      const tabs = JSON.parse(lire(`messages/${locale}/tabs.json`)) as {
        suppression: { bloqueurs: Record<string, string> };
      };
      for (const bloqueur of BLOQUEURS) {
        expect(typeof tabs.suppression.bloqueurs[bloqueur]).toBe('string');
        expect(tabs.suppression.bloqueurs[bloqueur].length).toBeGreaterThan(10);
      }
    }
  });
});

describe('l’écran', () => {
  const ecran = () => lire('src/app/suppression-de-compte.tsx');

  it('existe, et le profil y mène', () => {
    expect(ecran().length).toBeGreaterThan(500);
    // D149 — la porte était dans `profile.tsx`, absorbé par `parametres.tsx`.
    expect(lire('src/app/parametres.tsx')).toContain("router.push('/suppression-de-compte')");
  });

  it('est derrière la porte d’identité, AVEC sa sortie (D104)', () => {
    /**
     * D193 — on vise la SORTIE, plus son orthographe. Cette ligne épinglait
     * `onDismiss={() => router.back()}` au caractère près et a rougi le jour
     * où le retour a cessé d'être nu. *On vise un USAGE, jamais une
     * orthographe* : ce qui compte est que la porte REÇOIVE une sortie, pas
     * la façon dont elle est écrite.
     */
    expect(ecran()).toMatch(/<IdentityGate[^>]*onDismiss=\{/);
    expect(ecran()).toMatch(/onDismiss=\{\(\)\s*=>\s*revenir\(/);
  });

  it('n’envoie que la forme canonique au serveur', () => {
    const source = ecran();
    expect(source).toContain('confirmationCanonique(mot)');
    expect(source).not.toMatch(/effacerMonCompte\(mot\)/);
  });

  it('traite un 401 comme une SESSION, pas comme une panne de réseau (D142)', () => {
    expect(ecran()).toContain('natureDeLEchec(');
    expect(ecran()).not.toMatch(/Vérifie ta connexion/);
  });

  it('ne suit pas son propre ordre d’étapes : il lit celui de la règle', () => {
    expect([...ETAPES]).toEqual(['verification', 'bloque', 'confirmation', 'code', 'effacement', 'fait']);
    expect(ecran()).toContain('etapeApresVerification(');
  });
});
