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
  PAYS_ISO,
  PAYS_SANS_CODE_POSTAL,
  adresseDuLieuChoisi,
  adresseEnUneLigneLocalisee,
  adresseManuelle,
  champsDuFormulaire,
  champsRequis,
  codePostalValide,
  leCodePostalExiste,
  manquesDeLAdresse,
  mettreEnAvantLaSaisieManuelle,
  offrirLaSaisieManuelle,
  paysQuiCorrespondent,
  sansAccents,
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

/* ══ D250 — LE PAYS SE CHOISIT, ET LA RECHERCHE NE DEMANDE PAS DE CLAVIER ══ */

describe('D250 la liste des pays, côté SITE', () => {
  /**
   * **Pourquoi ces fiches existent ici alors que le fichier est identique.**
   * *Une comparaison d’octets garde l’ÉGALITÉ de deux fichiers, jamais le
   * comportement d’une règle* (A224) — et ce côté-ci sert le visiteur qui n’a
   * pas installé l’application. On y vise, comme le reste de cette suite, ce
   * qui coûterait un client : un pays introuvable parce qu’il faut un accent.
   */
  const NOMS: Record<string, string> = {
    CI: "Côte d’Ivoire",
    CG: 'Congo-Brazzaville',
    CD: 'Congo-Kinshasa',
    FR: 'France',
    ST: 'São Tomé-et-Príncipe',
  };
  const nom = (code: string) => NOMS[code] ?? null;
  const codes = Object.keys(NOMS);

  it('« cote » trouve la Côte d’Ivoire — sans accent, sans apostrophe', () => {
    expect(paysQuiCorrespondent('cote', nom, { codes }).map((p) => p.code)).toEqual(['CI']);
    expect(paysQuiCorrespondent("cote d'ivoire", nom, { codes }).map((p) => p.code)).toEqual(['CI']);
  });

  it('« congo » trouve LES DEUX Congo, et le lot ne choisit pas pour le membre', () => {
    // Les deux sont des corridors servis. Deviner lequel serait exactement le
    // défaut que D240 refuse sur les codes postaux.
    expect(paysQuiCorrespondent('congo', nom, { codes }).map((p) => p.code).sort()).toEqual([
      'CD',
      'CG',
    ]);
  });

  it('la liste ISO porte les 249 codes attribués, et les 50 sans code postal en font partie', () => {
    expect(PAYS_ISO).toHaveLength(249);
    for (const pays of PAYS_SANS_CODE_POSTAL) expect(PAYS_ISO).toContain(pays);
  });

  it('un pays sans nom localisé n’apparaît jamais sous son code', () => {
    // « CG » dans une liste de pays n'aide personne : l'absence est plus
    // honnête qu'un identifiant technique.
    expect(paysQuiCorrespondent('', nom, { codes: [...codes, 'ZZ'] }).map((p) => p.code)).not.toContain(
      'ZZ'
    );
  });

  it('`sansAccents` réduit au comparable, et rien d’autre', () => {
    expect(sansAccents('São Tomé-et-Príncipe')).toBe('sao tome et principe');
    expect(sansAccents('  Côte   d’Ivoire  ')).toBe('cote d ivoire');
  });
});

describe('D250 le formulaire du site n’affiche que ce qui a un sens', () => {
  it('une ville ne demande pas de rue ; un lieu d’échange si', () => {
    expect(champsDuFormulaire('villes', 'FR')).toEqual(['city', 'countryCode']);
    expect(champsDuFormulaire('adresses', 'FR')[0]).toBe('streetLine1');
  });

  it('et le code postal disparaît en Côte d’Ivoire', () => {
    expect(champsDuFormulaire('adresses', 'CI')).not.toContain('postalCode');
  });

  it('la ligne affichée nomme le pays dans la langue du lecteur, jamais son code', () => {
    /**
     * `formattedAddress` porte le CODE : c'est la forme stockable. Ce qui
     * s'affiche porte le NOM — *un écran s'écrit dans la langue de celui qui le
     * lit* (D108) — et retombe sur le code plutôt que sur rien, parce qu'une
     * adresse sans pays se lit comme une adresse locale.
     */
    const tapee = adresseManuelle({ city: 'Abidjan', countryCode: 'CI' });
    expect(tapee.formattedAddress).toBe('Abidjan, CI');
    expect(adresseEnUneLigneLocalisee(tapee, () => "Côte d’Ivoire")).toBe("Abidjan, Côte d’Ivoire");
    expect(adresseEnUneLigneLocalisee(tapee, () => null)).toBe('Abidjan, CI');
  });
});
