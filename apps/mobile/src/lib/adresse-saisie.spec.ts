import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  CHAMPS_DADRESSE,
  ETATS_DE_LAUTOCOMPLETION,
  FORMATS_DE_CODE_POSTAL,
  PAYS_SANS_CODE_POSTAL,
  SOURCES_DADRESSE,
  adresseDuLieuChoisi,
  adresseEnUneLigne,
  adresseManuelle,
  champsRequis,
  codePaysPropre,
  codePostalValide,
  leCodePostalExiste,
  manquesDeLAdresse,
  mettreEnAvantLaSaisieManuelle,
  offrirLaSaisieManuelle,
} from '@/lib/adresse-saisie';

/**
 * adresse-saisie.spec.ts — une adresse, deux façons de la donner (D240).
 * =========================================================================
 * Ce que ces fiches tiennent, et surtout ce qu'elles REFUSENT :
 *   ① une forme unique, qui dit TOUJOURS d'où elle vient ;
 *   ② la saisie manuelle offerte en permanence, mise en avant seulement quand
 *     la question vient d'être posée ;
 *   ③ **aucun code postal obligatoire** — cinquante pays n'en ont pas, dont
 *     neuf des corridors les plus servis ;
 *   ④ un format inconnu ne refuse RIEN ;
 *   ⑤ et les deux copies du module sont la même, à l'octet.
 */
const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

describe('① une forme unique, qui dit d’où elle vient', () => {
  it('un lieu CHOISI porte son `placeId`, ses coordonnées, et la source `autocompletion`', () => {
    const adresse = adresseDuLieuChoisi(
      'ChIJ-abc',
      {
        formattedAddress: '20 bd Diderot, 75012 Paris, France',
        streetLine1: '20 Boulevard Diderot',
        postalCode: '75012',
        city: 'Paris',
        region: 'Île-de-France',
        countryCode: 'fr',
        lat: 48.8443,
        lng: 2.3744,
      },
      'Porte 3'
    );
    expect(adresse.source).toBe('autocompletion');
    expect(adresse.placeId).toBe('ChIJ-abc');
    expect(adresse.countryCode).toBe('FR'); // mis en majuscules
    expect(adresse.complement).toBe('Porte 3');
    expect(adresse.lat).toBe(48.8443);
  });

  it('une adresse MANUELLE n’a NI `placeId` NI coordonnées — et ce n’est pas un oubli', () => {
    // *Mieux vaut une absence qu'une valeur qui a l'air juste.* On ne géocode
    // pas : une adresse est tapée parce que Google ne la connaît pas, et le
    // géocodage rendrait le centre de la ville.
    const adresse = adresseManuelle({
      streetLine1: '12 rue des Lilas',
      city: 'Brazzaville',
      countryCode: 'CG',
    });
    expect(adresse.source).toBe('manuelle');
    expect(adresse.placeId).toBeNull();
    expect(adresse.lat).toBeNull();
    expect(adresse.lng).toBeNull();
  });

  it('le code de région vient du relais et JAMAIS d’un formulaire', () => {
    // Aucun écran ne demande un code de région : le prétendre en saisie
    // manuelle serait une valeur inventée.
    expect(
      adresseDuLieuChoisi('x', { city: 'Paris', countryCode: 'FR', regionCode: 'FR-IDF' }).regionCode
    ).toBe('FR-IDF');
    expect(adresseManuelle({ city: 'Paris', countryCode: 'FR' }).regionCode).toBeNull();
  });

  it('la source est la SEULE façon de distinguer « on ne sait pas » de « il n’y en a pas »', () => {
    // Un lieu choisi peut aussi n'avoir aucune coordonnée (Google muet sur ce
    // point) : sans la source, l'appelant ne saurait pas s'il peut en espérer.
    const choisiSansCoords = adresseDuLieuChoisi('ChIJ-x', { city: 'Lomé', countryCode: 'TG' });
    expect(choisiSansCoords.lat).toBeNull();
    expect(choisiSansCoords.source).toBe('autocompletion');
    expect(SOURCES_DADRESSE).toEqual(['autocompletion', 'manuelle']);
  });

  it('rien n’est jamais la chaîne VIDE — elle se lit comme une saisie', () => {
    const adresse = adresseManuelle({
      streetLine1: '   ',
      complement: '',
      postalCode: ' ',
      city: 'Abidjan',
      countryCode: 'CI',
    });
    expect(adresse.streetLine1).toBeNull();
    expect(adresse.complement).toBeNull();
    expect(adresse.postalCode).toBeNull();
  });

  it('les espaces en trop sont réduits, pas conservés', () => {
    expect(adresseManuelle({ city: '  Pointe-Noire  ' }).city).toBe('Pointe-Noire');
    expect(adresseManuelle({ streetLine1: '12   rue   des  Lilas' }).streetLine1).toBe(
      '12 rue des Lilas'
    );
  });

  it('un code pays bancal vaut `null` — il voyage jusqu’à une table de zones', () => {
    for (const brut of ['f', 'FRA', '', '  ', 'f1', null, undefined]) {
      expect(codePaysPropre(brut)).toBeNull();
    }
    expect(codePaysPropre(' ci ')).toBe('CI');
  });
});

describe('① bis — la ligne d’affichage', () => {
  it('elle se recompose quand Google n’en donne pas', () => {
    expect(
      adresseManuelle({
        streetLine1: '12 rue des Lilas',
        postalCode: '75012',
        city: 'Paris',
        countryCode: 'FR',
      }).formattedAddress
    ).toBe('12 rue des Lilas, 75012 Paris, FR');
  });

  it('elle n’affiche pas de virgule orpheline quand il manque des morceaux', () => {
    expect(adresseManuelle({ city: 'Brazzaville', countryCode: 'CG' }).formattedAddress).toBe(
      'Brazzaville, CG'
    );
    expect(adresseManuelle({ city: 'Lomé' }).formattedAddress).toBe('Lomé');
    expect(adresseManuelle({}).formattedAddress).toBe('');
  });

  it('LE COMPLÉMENT N’Y FIGURE PAS — il est privé (régime de `details`, D232)', () => {
    const adresse = adresseManuelle({
      streetLine1: '12 rue des Lilas',
      complement: '3e étage, code 4512',
      city: 'Paris',
      countryCode: 'FR',
    });
    expect(adresse.formattedAddress).not.toContain('étage');
    expect(adresse.formattedAddress).not.toContain('4512');
    expect(adresse.complement).toBe('3e étage, code 4512');
  });

  it('l’adresse de Google l’emporte sur la recomposition', () => {
    const adresse = adresseDuLieuChoisi('x', {
      formattedAddress: 'Gare de Lyon, Paris',
      city: 'Paris',
      countryCode: 'FR',
    });
    expect(adresseEnUneLigne(adresse)).toBe('Gare de Lyon, Paris');
  });
});

describe('② la porte vers la saisie manuelle', () => {
  it('elle est OUVERTE partout, sauf pendant le chargement', () => {
    // *Une porte qui n'apparaît qu'en cas de panne se cherche au mauvais
    // moment.*
    for (const etat of ETATS_DE_LAUTOCOMPLETION) {
      expect(offrirLaSaisieManuelle(etat)).toBe(etat !== 'charge');
    }
  });

  it('elle n’est MISE EN AVANT que quand la question vient d’être posée', () => {
    // *Une invitation permanente n'est plus une invitation, c'est un deuxième
    // bouton.*
    expect(mettreEnAvantLaSaisieManuelle('aucun')).toBe(true);
    expect(mettreEnAvantLaSaisieManuelle('indisponible')).toBe(true);
    expect(mettreEnAvantLaSaisieManuelle('repos')).toBe(false);
    expect(mettreEnAvantLaSaisieManuelle('resultats')).toBe(false);
    expect(mettreEnAvantLaSaisieManuelle('charge')).toBe(false);
  });

  it('les cinq états sont nommés, et « aucun » n’est pas « indisponible »', () => {
    // La garde de `places-relay` : *un écran qui confond les deux fait retaper
    // une saisie juste.*
    expect(ETATS_DE_LAUTOCOMPLETION).toHaveLength(5);
    expect(ETATS_DE_LAUTOCOMPLETION).toContain('aucun');
    expect(ETATS_DE_LAUTOCOMPLETION).toContain('indisponible');
  });
});

describe('③ ce qui est OBLIGATOIRE — et ce qui ne l’est pas', () => {
  it('la ville et le pays, partout', () => {
    expect(champsRequis('FR')).toEqual(['city', 'countryCode']);
    expect(champsRequis('CG')).toEqual(['city', 'countryCode']);
    expect(champsRequis(null)).toEqual(['city', 'countryCode']);
  });

  it('NI LA RUE NI LE CODE POSTAL — une adresse sert à se retrouver, pas à coller une étiquette', () => {
    expect(champsRequis('FR')).not.toContain('streetLine1');
    expect(champsRequis('FR')).not.toContain('postalCode');
    expect(manquesDeLAdresse({ city: 'Paris', countryCode: 'FR' })).toEqual([]);
  });

  it('elle NOMME ce qui manque, au lieu de dire non', () => {
    // Un message porte les champs fautifs : *une assertion booléenne aurait dit
    // « false », et il aurait fallu les chercher un par un* — un formulaire,
    // c'est pareil.
    expect(manquesDeLAdresse({ streetLine1: '12 rue des Lilas' })).toEqual([
      'city',
      'countryCode',
    ]);
    expect(manquesDeLAdresse({ city: 'Paris' })).toEqual(['countryCode']);
  });

  it('un code postal DONNÉ mais invalide manque ; absent, il ne manque pas', () => {
    expect(manquesDeLAdresse({ city: 'Paris', countryCode: 'FR', postalCode: '7501' })).toEqual([
      'postalCode',
    ]);
    expect(manquesDeLAdresse({ city: 'Paris', countryCode: 'FR', postalCode: '75012' })).toEqual([]);
    expect(manquesDeLAdresse({ city: 'Paris', countryCode: 'FR' })).toEqual([]);
  });

  it('les cinq champs du formulaire sont nommés', () => {
    expect(CHAMPS_DADRESSE).toEqual([
      'streetLine1',
      'complement',
      'postalCode',
      'city',
      'countryCode',
    ]);
  });
});

describe('④ LES CODES POSTAUX — et les cinquante pays qui n’en ont pas', () => {
  it('LES NEUF CORRIDORS DE YAMBA QUI N’EN ONT AUCUN', () => {
    // Vérifié le 06/12/2026. Exiger un code postal fermerait exactement ces
    // pays — c'est ce qui rend la question non négociable.
    for (const pays of ['CI', 'CG', 'CD', 'CM', 'GA', 'ML', 'BF', 'TG', 'BJ']) {
      expect(PAYS_SANS_CODE_POSTAL).toContain(pays);
      expect(leCodePostalExiste(pays)).toBe(false);
    }
  });

  it('la liste est sérieuse — cinquante entrées, toutes en ISO alpha-2, sans doublon', () => {
    // *Toute liste qui sert de garde doit prouver qu'elle contient quelque
    // chose* : vidée, les fiches ci-dessus passeraient en ne vérifiant rien.
    expect(PAYS_SANS_CODE_POSTAL.length).toBeGreaterThanOrEqual(45);
    for (const pays of PAYS_SANS_CODE_POSTAL) expect(pays).toMatch(/^[A-Z]{2}$/);
    expect(new Set(PAYS_SANS_CODE_POSTAL).size).toBe(PAYS_SANS_CODE_POSTAL.length);
  });

  it('un pays INCONNU est supposé en avoir — on ne retire pas un champ sur un doute', () => {
    expect(leCodePostalExiste('ZZ')).toBe(true);
    expect(leCodePostalExiste(null)).toBe(true);
    expect(leCodePostalExiste('FR')).toBe(true);
  });

  it('les dix formats épinglés acceptent ce qu’ils doivent accepter', () => {
    const justes: [string, string][] = [
      ['FR', '75012'],
      ['BE', '1000'],
      ['CH', '1201'],
      ['CA', 'H2X 1Y4'],
      ['CA', 'H2X1Y4'],
      ['US', '10001'],
      ['US', '10001-2345'],
      ['MA', '20000'],
      ['DZ', '16000'],
      ['TN', '1001'],
      ['SN', '10200'],
      ['NG', '100001'],
    ];
    for (const [pays, code] of justes) {
      expect(codePostalValide(code, pays)).toBe(true);
    }
  });

  it('et refusent ce qui est manifestement faux DANS CES pays', () => {
    const faux: [string, string][] = [
      ['FR', '7501'],
      ['FR', '750123'],
      ['FR', 'ABCDE'],
      ['BE', '10000'],
      ['CA', '12345'],
      ['US', '1234'],
      ['NG', '10000'],
    ];
    for (const [pays, code] of faux) {
      expect(codePostalValide(code, pays)).toBe(false);
    }
  });

  it('UN FORMAT QU’ON NE CONNAÎT PAS NE REFUSE RIEN — y compris le Royaume-Uni', () => {
    // Le format réel du GB demande une expression d'une centaine de caractères,
    // et *un format qu'on ne maîtrise pas se laisse passer plutôt que de
    // refuser une adresse juste.*
    expect(FORMATS_DE_CODE_POSTAL.GB).toBeUndefined();
    for (const code of ['SW1A 1AA', 'EC1A1BB', 'tout et son contraire']) {
      expect(codePostalValide(code, 'GB')).toBe(true);
    }
    expect(codePostalValide('12345', 'JP')).toBe(true); // format non épinglé
  });

  it('un code postal ABSENT est toujours recevable', () => {
    for (const code of [null, '', '   ']) {
      expect(codePostalValide(code, 'FR')).toBe(true);
    }
  });

  it('un code posé dans un pays SANS code postal ne bloque personne', () => {
    // Le champ ne devrait pas être affiché ; s'il porte quelque chose malgré
    // tout (donnée ancienne, collage), on ne bloque pas pour un champ qu'on
    // s'apprête à retirer.
    expect(codePostalValide('99999', 'CI')).toBe(true);
  });

  it('les dix formats sont des expressions ANCRÉES — sinon « 75012abc » passerait', () => {
    for (const [pays, format] of Object.entries(FORMATS_DE_CODE_POSTAL)) {
      expect(format.source.startsWith('^')).toBe(true);
      expect(format.source.endsWith('$')).toBe(true);
      expect(pays).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('aucun pays ne figure à la fois SANS code postal et AVEC un format', () => {
    // Une contradiction interne rendrait le format inatteignable, et
    // personne ne le saurait.
    for (const pays of Object.keys(FORMATS_DE_CODE_POSTAL)) {
      expect(PAYS_SANS_CODE_POSTAL).not.toContain(pays);
    }
  });
});

describe('⑤ les deux copies du module sont la MÊME', () => {
  it('octet pour octet', () => {
    // Neuvième paire dupliquée à dessein. Le site ne peut pas importer un
    // module du téléphone, et l'inverse non plus : *un `import` à travers une
    // frontière de projet est une dépendance de BUILD* (D93).
    const ici = readFileSync(join(MOBILE, 'src/lib/adresse-saisie.ts'), 'utf8');
    const la = readFileSync(join(WEB, 'src/lib/adresse-saisie.ts'), 'utf8');
    expect(la).toBe(ici);
  });

  it('et la forme servie correspond AU CONTRAT du relais', () => {
    /**
     * `AdresseSaisie` n'est pas le DTO du relais : elle ajoute `source` et
     * `complement`, qui n'existent pas chez Google. Mais tout ce qu'elle
     * reprend doit porter le MÊME nom, sans quoi un mapping s'installerait
     * entre les deux — et *un mapping entre deux formes voisines est un endroit
     * où elles vont diverger.*
     */
    const contrat = readFileSync(
      resolve(MOBILE, '../../packages/libs/api-contracts/src/places/places.schema.ts'),
      'utf8'
    );
    const debut = contrat.indexOf('export const PlaceDetailsResponseSchema');
    expect(debut).toBeGreaterThanOrEqual(0); // sans la garde, la tranche serait vide (D98)
    const bloc = contrat
      .slice(debut, contrat.indexOf('.strict()', debut))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '');
    /**
     * On vise l'INTERSECTION, pas une liste écrite à la main — et c'est ce qui
     * rend cette fiche indépendante de l'ordre des fusions : les quatre champs
     * d'adresse arrivent au contrat avec D239, qui est une autre PR. *Une
     * fiche qui épingle le contenu d'une branche voisine couple deux lots sans
     * le dire.*
     *
     * La propriété voulue, elle, ne dépend d'aucune fusion : **tout champ que
     * les deux formes ont en commun porte le même nom.** Un renommage d'un
     * côté la ferait rougir.
     */
    const duContrat = [...bloc.matchAll(/^\s{4}([a-zA-Z][a-zA-Z0-9]*):/gm)].map((m) => m[1]);
    expect(duContrat.length).toBeGreaterThanOrEqual(6); // la fiche a bien lu quelque chose
    const deLaForme = Object.keys(
      adresseManuelle({ city: 'Paris', countryCode: 'FR' })
    );
    const communs = duContrat.filter((champ) => deLaForme.includes(champ));
    // Au moins la ville, le pays, les coordonnées et l'adresse formatée.
    expect(communs).toContain('city');
    expect(communs).toContain('countryCode');
    expect(communs).toContain('lat');
    expect(communs).toContain('lng');
    expect(communs).toContain('formattedAddress');
    // Et aucun champ du contrat ne porte un nom VOISIN mais différent côté
    // forme commune — le seul écart admis est l'ABSENCE, jamais le renommage.
    for (const champ of duContrat) {
      if (deLaForme.includes(champ)) continue;
      // `country` (le nom en toutes lettres) ne se garde pas : il se
      // recalcule depuis le code (D140), et le stocker serait une seconde
      // source de vérité.
      expect(['country']).toContain(champ);
    }
  });
});
