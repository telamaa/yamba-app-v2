/**
 * adresse-saisie.spec.ts — une adresse, deux façons de la donner, côté SITE (D240).
 * ====================================================================================
 * Le module est **dupliqué octet pour octet** avec le téléphone, et une fiche du
 * harnais mobile compare les deux copies. Celle-ci garde le COMPORTEMENT de ce
 * côté — *une comparaison octet pour octet garde l'ÉGALITÉ de deux fichiers,
 * jamais le comportement d'une règle ; une règle fausse des deux côtés resterait
 * verte* (A224).
 *
 * Elle vise en priorité **ce qui coûterait un client** : un code postal exigé
 * là où le pays n'en a pas.
 */
import {
  FORMATS_DE_CODE_POSTAL,
  PAYS_SANS_CODE_POSTAL,
  adresseDuLieuChoisi,
  adresseManuelle,
  champsRequis,
  codePostalValide,
  leCodePostalExiste,
  manquesDeLAdresse,
  mettreEnAvantLaSaisieManuelle,
  offrirLaSaisieManuelle,
} from '@/lib/adresse-saisie';

describe('D240 ① la forme commune dit toujours d’où elle vient', () => {
  it('autocomplétion : identifiant et coordonnées ; manuelle : ni l’un ni l’autre', () => {
    const choisie = adresseDuLieuChoisi('ChIJ', {
      city: 'Paris',
      countryCode: 'FR',
      lat: 48.85,
      lng: 2.35,
    });
    expect(choisie.source).toBe('autocompletion');
    expect(choisie.placeId).toBe('ChIJ');
    expect(choisie.lat).toBe(48.85);

    const tapee = adresseManuelle({ city: 'Abidjan', countryCode: 'CI' });
    expect(tapee.source).toBe('manuelle');
    expect(tapee.placeId).toBeNull();
    expect(tapee.lat).toBeNull();
  });

  it('le complément est gardé mais JAMAIS dans la ligne affichée (régime D232)', () => {
    const a = adresseManuelle({
      streetLine1: '12 rue des Lilas',
      complement: '3e étage',
      city: 'Paris',
      countryCode: 'FR',
    });
    expect(a.complement).toBe('3e étage');
    expect(a.formattedAddress).not.toContain('étage');
  });
});

describe('D240 ② la porte vers la saisie manuelle', () => {
  it('ouverte partout sauf pendant le chargement', () => {
    expect(offrirLaSaisieManuelle('repos')).toBe(true);
    expect(offrirLaSaisieManuelle('aucun')).toBe(true);
    expect(offrirLaSaisieManuelle('indisponible')).toBe(true);
    expect(offrirLaSaisieManuelle('charge')).toBe(false);
  });

  it('mise en avant SEULEMENT après une recherche sans résultat ou un relais muet', () => {
    expect(mettreEnAvantLaSaisieManuelle('aucun')).toBe(true);
    expect(mettreEnAvantLaSaisieManuelle('indisponible')).toBe(true);
    expect(mettreEnAvantLaSaisieManuelle('repos')).toBe(false);
    expect(mettreEnAvantLaSaisieManuelle('resultats')).toBe(false);
  });
});

describe('D240 ③ CE QUI COÛTERAIT UN CLIENT — le code postal exigé', () => {
  it('les neuf corridors de Yamba qui n’ont AUCUN code postal', () => {
    // Vérifié le 06/12/2026. Exiger un code postal fermerait exactement ces
    // pays : c'est le cœur du challenge de ce lot.
    for (const pays of ['CI', 'CG', 'CD', 'CM', 'GA', 'ML', 'BF', 'TG', 'BJ']) {
      expect(leCodePostalExiste(pays)).toBe(false);
    }
  });

  it('une adresse de Brazzaville, sans rue ni code postal, est COMPLÈTE', () => {
    expect(manquesDeLAdresse({ city: 'Brazzaville', countryCode: 'CG' })).toEqual([]);
  });

  it('seuls la ville et le pays sont requis, partout', () => {
    expect(champsRequis('FR')).toEqual(['city', 'countryCode']);
    expect(manquesDeLAdresse({})).toEqual(['city', 'countryCode']);
  });

  it('un format épinglé refuse ce qui est faux…', () => {
    expect(codePostalValide('7501', 'FR')).toBe(false);
    expect(codePostalValide('75012', 'FR')).toBe(true);
  });

  it('…et un format INCONNU ne refuse rien', () => {
    expect(FORMATS_DE_CODE_POSTAL.GB).toBeUndefined();
    expect(codePostalValide('SW1A 1AA', 'GB')).toBe(true);
    expect(codePostalValide('quelque chose', 'JP')).toBe(true);
  });

  it('la liste des pays sans code postal n’est pas vide, et n’a aucun doublon', () => {
    // *Toute liste qui sert de garde doit prouver qu'elle contient quelque
    // chose* : vidée, les fiches ci-dessus passeraient sans rien vérifier.
    expect(PAYS_SANS_CODE_POSTAL.length).toBeGreaterThanOrEqual(45);
    expect(new Set(PAYS_SANS_CODE_POSTAL).size).toBe(PAYS_SANS_CODE_POSTAL.length);
  });
});
