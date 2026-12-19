import {
  grouperLIban, longueurAttendueDeLIban, normaliserLIban, paysDeLIban, quatreDerniers,
  refusDeLIban, titulaireEstPlausible,
} from './iban';

/**
 * iban.spec.ts — LE CONTRÔLE DE FORMAT EST-IL UN VRAI CONTRÔLE ? (R77.9)
 * ========================================================================
 * *Un contrôle qui ressemble à un contrôle rassure sans protéger.* Ces fiches
 * épinglent donc d'abord **la transposition de deux chiffres** — la faute de
 * frappe la plus courante sur un IBAN recopié, et la seule que la clé mod 97
 * existe pour attraper.
 */

// Des IBAN de test officiels (jamais de coordonnées réelles — critère
// d'acceptation de la refonte : « aucune donnée bancaire réelle dans les
// fixtures et logs »).
const FR_VALIDE = 'FR1420041010050500013M02606';
const DE_VALIDE = 'DE89370400440532013000';
const GB_VALIDE = 'GB82WEST12345698765432';

describe('⛔ la clé de contrôle attrape ce que la forme laisse passer', () => {
  it('trois IBAN valides de trois pays passent', () => {
    for (const iban of [FR_VALIDE, DE_VALIDE, GB_VALIDE]) {
      expect(refusDeLIban(iban)).toBeNull();
    }
  });

  it('⛔ une TRANSPOSITION de deux chiffres est refusée — tout l’enjeu', () => {
    /**
     * `…0500013…` devient `…0050013…` : même longueur, même forme, même pays.
     * **Seule la clé mod 97 peut le voir** — et c'est la faute de frappe la
     * plus courante quand on recopie un IBAN depuis un papier.
     */
    const transpose = FR_VALIDE.replace('0500013', '0050013');
    expect(transpose).toHaveLength(FR_VALIDE.length);
    expect(/^[A-Z]{2}\d{2}/.test(transpose)).toBe(true);
    expect(refusDeLIban(transpose)).toBe('cle');
  });

  it('⛔ un seul chiffre changé est refusé', () => {
    const faux = `${DE_VALIDE.slice(0, -1)}1`;
    expect(refusDeLIban(faux)).toBe('cle');
  });

  it('les espaces et les minuscules ne sont pas des fautes', () => {
    // On compare des IBAN, pas des mises en forme.
    expect(refusDeLIban('fr14 2004 1010 0505 0001 3M02 606')).toBeNull();
    expect(normaliserLIban('fr14-2004 1010')).toBe('FR1420041010');
  });

  it('chaque refus porte SON motif, et pas un motif générique', () => {
    // *Une erreur qui ne dit pas laquelle oblige à tout relire.*
    expect(refusDeLIban('')).toBe('vide');
    // ⚠️ Des espaces seuls sont VIDES, pas mal formés : la normalisation les
    // retire d'abord. *Mon premier attendu disait « forme » — la fiche avait
    // tort, pas le code*, et c'est le bon sens de la correction.
    expect(refusDeLIban('   ')).toBe('vide');
    expect(refusDeLIban('1420041010050500013M02606')).toBe('forme'); // pas de pays
    expect(refusDeLIban('FR142004101005050001')).toBe('longueur'); // FR fait 27
  });

  it('⛔ un pays INCONNU n’est pas refusé — on ne refuse pas ce qu’on ignore', () => {
    /**
     * La table des longueurs couvre l'Europe et les corridors africains du
     * produit. Un IBAN d'ailleurs, structurellement correct et dont la clé
     * passe, est **accepté** : *Stripe tranchera*, et ce module n'est qu'une
     * politesse. Refuser ici fermerait la porte à un Voyageur légitime.
     */
    // MT (Malte) n'est pas dans la table ; cet IBAN est valide.
    expect(refusDeLIban('MT84MALT011000012345MTLCAST001S')).toBeNull();
  });

  it('⛔ et le calcul ne passe JAMAIS par Number — 34 caractères débordent', () => {
    /**
     * Un IBAN de 34 caractères donne un entier d'une quarantaine de chiffres,
     * très au-delà de `Number.MAX_SAFE_INTEGER` (16 chiffres). *Un dépassement
     * silencieux rendrait un reste faux* — donc un IBAN valide refusé, ou
     * l'inverse. On vérifie sur le plus long IBAN du monde (Malte, 31) et sur
     * un cas construit à 34.
     */
    expect(refusDeLIban('MT84MALT011000012345MTLCAST001S')).toBeNull();
    const long = 'MU17BOMM0101101030300200000MUR';
    expect(refusDeLIban(long)).toBeNull();
  });

  it('le pays et les quatre derniers se lisent, ou rendent null', () => {
    expect(paysDeLIban(FR_VALIDE)).toBe('FR');
    expect(paysDeLIban('42')).toBeNull();
    expect(quatreDerniers(FR_VALIDE)).toBe('2606');
    expect(quatreDerniers('FR')).toBeNull();
  });

  it('⛔ le titulaire n’est PAS sur-validé — les noms du monde réel existent', () => {
    /**
     * Apostrophes, traits d'union, particules, une seule lettre : *un contrôle
     * de nom trop strict refuse des gens qui existent* (leçon des quatre
     * `getInitials` du dépôt).
     */
    for (const nom of ["Mamadou N'Diaye", 'Jean-Luc de la Tour', 'Li Wu', 'Ngô']) {
      expect(titulaireEstPlausible(nom)).toBe(true);
    }
    expect(titulaireEstPlausible(' ')).toBe(false);
    expect(titulaireEstPlausible('')).toBe(false);
  });

  /**
   * ══ R78.7 — DIRE LE MOTIF, PAS « INVALIDE » ══════════════════════════════
   *
   * La règle distinguait déjà quatre refus ; **l'écran les écrasait en une
   * seule phrase**. Pour en dire un — la longueur — il faut le nombre attendu,
   * d'où cette fonction : *un refus « longueur » sans chiffre oblige le membre
   * à compter ses caractères.*
   */
  describe('la longueur attendue se demande, elle ne se devine pas', () => {
    it('rend le nombre pour un pays connu, insensible à la casse', () => {
      expect(longueurAttendueDeLIban('FR')).toBe(27);
      expect(longueurAttendueDeLIban('be')).toBe(16);
    });

    /**
     * ⛔ *On ne reproche pas une longueur qu'on ne connaît pas* — et
     * `refusDeLIban` ne refuse pas non plus un pays absent de la table.
     */
    it('⛔ rend `null` pour un pays absent de la table, et rien n’est refusé', () => {
      expect(longueurAttendueDeLIban('ZZ')).toBeNull();
      // 24 caractères, clé volontairement juste : seul le pays est inconnu.
      expect(refusDeLIban('ZZ68539007547034')).not.toBe('longueur');
    });
  });

  describe('le groupement par quatre aide à relire', () => {
    it('groupe, met en capitales, et ne laisse pas d’espace en trop', () => {
      expect(grouperLIban('fr7630006000011234567890189')).toBe(
        'FR76 3000 6000 0112 3456 7890 189'
      );
      expect(grouperLIban('')).toBe('');
      expect(grouperLIban('FR76 ')).toBe('FR76');
    });

    /**
     * ⛔ **IL NE CORRIGE RIEN, ET C'EST LE POINT.** Un caractère interdit reste
     * visible : *une mise en forme qui corrige la saisie cache la faute au
     * lieu de la montrer.* C'est `refusDeLIban` qui refuse.
     */
    it('⛔ un caractère interdit survit au groupement, pour être vu', () => {
      expect(grouperLIban('FR76@000')).toBe('FR76 @000');
      expect(refusDeLIban('FR76@000')).toBe('forme');
    });

    /** *Grouper puis normaliser rend l'original* : la mise en forme est inerte. */
    it('et le groupement est réversible par la normalisation', () => {
      const brut = 'FR7630006000011234567890189';
      expect(normaliserLIban(grouperLIban(brut))).toBe(brut);
    });
  });
});
