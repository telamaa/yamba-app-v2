/**
 * consentement-parite.spec.ts — R41.6 ③ (D343) : les deux fronts prouvent la même chose
 * =====================================================================================
 * **Le téléphone est la RAISON de D343 1C.** Si la version venait du serveur, une
 * app installée depuis des mois ferait signer un texte que son porteur n'a jamais
 * vu. C'est donc ici que la règle se vérifie en premier.
 *
 * ── CE QU'ELLE GARDE ────────────────────────────────────────────────────────
 *   ① le téléphone envoie **les trois versions**, lues dans `LEGAL_VERSIONS` ;
 *   ② il n'envoie plus les deux booléens ;
 *   ③ **les mêmes champs que le site** — mesurés dans les deux sources, jamais
 *      importés (D93 : un import à travers une frontière de projet est une
 *      dépendance de build, et coupler deux contrôles de CI coûte 53 s) ;
 *   ④ le refus est **atteignable** : liste blanche + les deux dictionnaires.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { LEGAL_VERSIONS } from '@packages/legal/versions';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const SITE = resolve(MOBILE, '../user-ui');

const lire = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');

const envoiMobile = (): string => sansCommentaires(lire(MOBILE, 'src/lib/api/booking.api.ts'));
const envoiSite = (): string => sansCommentaires(lire(SITE, 'src/services/booking.api.ts'));

describe('① le téléphone envoie les trois versions', () => {
  it('le champ du contrat est présent, les deux booléens ont disparu', () => {
    const s = envoiMobile();
    expect(s).toContain('acceptedLegalVersions');
    expect(s).not.toMatch(/charterAccepted:\s*draft/);
    expect(s).not.toMatch(/termsAccepted:\s*draft/);
  });

  it('elles sont LUES dans LEGAL_VERSIONS, jamais écrites en dur', () => {
    /**
     * Une date recopiée serait juste le jour de sa copie et fausse le lendemain
     * — et le serveur refuserait la réservation, ce qui est la bonne
     * conséquence au pire moment. On interdit donc tout littéral de date dans
     * ce fichier.
     */
    const s = envoiMobile();
    for (const cle of ['shipper_charter', 'sales_terms', 'transport_contract']) {
      expect(s).toContain(`LEGAL_VERSIONS.${cle}`);
    }
    expect(s).not.toMatch(/['"`]\d{4}-\d{2}-\d{2}['"`]/);
  });

  it('et les trois clés existent réellement', () => {
    // Une clé inventée rendrait `undefined`, que le contrat refuserait en 400 —
    // donc une réservation impossible, découverte à l'écran.
    for (const cle of ['shipper_charter', 'sales_terms', 'transport_contract'] as const) {
      expect(LEGAL_VERSIONS[cle]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe('② les deux fronts envoient les MÊMES champs', () => {
  /** Les champs de l'objet `versionsAcceptees()` d'un front. */
  const champsDe = (source: string): string[] => {
    const bloc = /function versionsAcceptees\([\s\S]*?return \{([\s\S]*?)\};/.exec(source)?.[1] ?? '';
    return [...bloc.matchAll(/^\s*(\w+):/gm)].map(([, c]) => c).sort();
  };

  it('le dépouillement trouve bien les deux blocs — contre-mesure', () => {
    // *Un balayage qui ne trouve rien est vert pour la pire des raisons* : deux
    // listes vides seraient « égales ».
    expect(champsDe(envoiMobile())).toHaveLength(3);
    expect(champsDe(envoiSite())).toHaveLength(3);
  });

  it('et les deux listes sont identiques', () => {
    expect(champsDe(envoiMobile())).toEqual(champsDe(envoiSite()));
  });
});

describe('③ le refus se LIT sur le téléphone', () => {
  it('il est dans la liste blanche de l’écran de paiement', () => {
    // *Une liste blanche qui oublie un code rend sa traduction inatteignable.*
    expect(sansCommentaires(lire(MOBILE, 'src/app/booking/payment/index.tsx'))).toContain(
      'LEGAL_VERSION_OUTDATED'
    );
  });

  it('et traduit dans les DEUX dictionnaires du mobile', () => {
    for (const langue of ['fr', 'en']) {
      const dico = JSON.parse(lire(MOBILE, `messages/${langue}/booking.json`));
      expect(dico.payment.errors.LEGAL_VERSION_OUTDATED.length).toBeGreaterThan(30);
    }
  });

  it('les deux fronts disent la même chose, dans la même langue', () => {
    /**
     * Pas une égalité de chaîne : les deux produits n'ont pas la même place à
     * l'écran. Mais les deux doivent nommer le MÊME geste de sortie — relire —
     * sinon le même refus se lit différemment selon l'appareil.
     */
    for (const langue of ['fr', 'en']) {
      const duMobile: string = JSON.parse(lire(MOBILE, `messages/${langue}/booking.json`)).payment
        .errors.LEGAL_VERSION_OUTDATED;
      const duSite: string = JSON.parse(lire(SITE, `messages/${langue}/booking.json`)).step4.errors
        .LEGAL_VERSION_OUTDATED;
      expect(duMobile).toBe(duSite);
    }
  });
});
