/**
 * login-code-refus.spec.ts — ce que l'écran fait d'un refus, et ce qu'il ne fait pas (D158)
 * ===========================================================================================
 * Trois propriétés, et aucune ne se voit en lisant l'écran :
 *
 *   ① **Un code inconnu ne s'affiche JAMAIS tel quel.** La liste est FERMÉE :
 *      `TOO_MANY_REQUESTS_FROM_IP` sous les yeux d'un Expéditeur est un identifiant
 *      technique, pas une phrase (défaut D83, payé sur l'écran de paiement).
 *   ② **Les refus de SAISIE ne sont pas repris ici.** `OtpVerifyView` sait déjà dire un code
 *      faux, invalidé, expiré ou verrouillé, avec ses essais restants et son compte à
 *      rebours. Un deuxième message pour un refus déjà traité, c'est deux endroits où se
 *      tromper — et deux textes qui divergeront.
 *   ③ **Un seul refus termine le parcours.** Le compte suspendu : le code était BON
 *      (D158 1C), insister ne servira jamais. Le quota réseau, lui, se purge tout seul.
 *
 * Et une quatrième, qui est la raison d'être du fichier : **ces règles sont PURES**, donc
 * éprouvables. Une règle écrite dans l'écran qui s'en sert ne protège que cet écran (D93).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  CODES_DE_REFUS_TRADUITS,
  CODES_DE_SAISIE,
  cleDeRefus,
  estDejaDitParLaSaisie,
  estFatal,
} from './login-code-refus';

describe('estFatal — un seul refus termine le parcours (③)', () => {
  it('le compte suspendu sort de la salle d’attente', () => {
    expect(estFatal('ACCOUNT_SUSPENDED')).toBe(true);
  });

  it('tout le reste y reste — un verrou et un quota se purgent, eux', () => {
    for (const code of ['OTP_INCORRECT', 'OTP_INVALIDATED', 'OTP_EXPIRED', 'OTP_LOCKED', 'TOO_MANY_REQUESTS_FROM_IP']) {
      expect(estFatal(code)).toBe(false);
    }
    expect(estFatal(null)).toBe(false);
    expect(estFatal(undefined)).toBe(false);
  });
});

describe('cleDeRefus — la liste est FERMÉE (①)', () => {
  it('les deux refus que CET écran traduit rendent une clé calculée', () => {
    expect(cleDeRefus('ACCOUNT_SUSPENDED')).toBe('loginCode.errors.ACCOUNT_SUSPENDED');
    expect(cleDeRefus('TOO_MANY_REQUESTS_FROM_IP')).toBe('loginCode.errors.TOO_MANY_REQUESTS_FROM_IP');
  });

  it('un code inconnu ne devient PAS une clé : l’écran retombe sur un message générique', () => {
    // Si cette fiche tombe, un identifiant technique finit sous les yeux d'un membre.
    for (const inconnu of ['WAT', 'INTERNAL_ERROR', 'P2002', '', 'loginCode.errors.evil']) {
      expect(cleDeRefus(inconnu)).toBeNull();
    }
    expect(cleDeRefus(null)).toBeNull();
    expect(cleDeRefus(undefined)).toBeNull();
  });

  it('aucune clé ne se construit à partir d’une valeur qui n’est pas une chaîne', () => {
    expect(cleDeRefus(42 as unknown as string)).toBeNull();
    expect(cleDeRefus({} as unknown as string)).toBeNull();
  });
});

describe('estDejaDitParLaSaisie — on ne double pas un message (②)', () => {
  it('les quatre refus de saisie appartiennent à l’écran partagé', () => {
    for (const code of CODES_DE_SAISIE) expect(estDejaDitParLaSaisie(code)).toBe(true);
  });

  it('et aucun d’eux n’est traduit ici : les deux listes sont DISJOINTES', () => {
    // La propriété qui compte : un refus appartient à un seul endroit. Sans elle, on
    // écrirait deux phrases pour un même événement, et elles divergeraient.
    for (const code of CODES_DE_REFUS_TRADUITS) expect(estDejaDitParLaSaisie(code)).toBe(false);
    for (const code of CODES_DE_SAISIE) expect(cleDeRefus(code)).toBeNull();
  });
});

describe('les codes épinglés sont ceux que le SERVEUR envoie vraiment', () => {
  /** Le contrôleur, lu sur le disque — jamais importé (il tire Prisma et Redis). */
  const controleur = readFileSync(
    resolve(__dirname, '../../../auth-service/src/controller/auth-login-code.controller.ts'),
    'utf8'
  );

  it('`ACCOUNT_SUSPENDED` est bien le refus du compte suspendu, côté serveur', () => {
    // *Un front qui épingle un code que le serveur n'envoie pas garde un fantôme* — et
    // l'inverse, un code envoyé que personne n'attend, affiche un identifiant technique.
    expect(controleur).toContain('ACCOUNT_SUSPENDED');
  });

  it('le quota par IP porte bien `TOO_MANY_REQUESTS_FROM_IP`, posé par le routeur', () => {
    const routeur = readFileSync(
      resolve(__dirname, '../../../auth-service/src/routes/auth.router.ts'),
      'utf8'
    );
    expect(routeur).toContain('TOO_MANY_REQUESTS_FROM_IP');
  });

  it('et les quatre refus de saisie viennent du moteur OTP partagé', () => {
    const moteur = readFileSync(
      resolve(__dirname, '../../../auth-service/src/utils/auth.helper.ts'),
      'utf8'
    );
    for (const code of CODES_DE_SAISIE) expect(moteur).toContain(code);
  });
});
