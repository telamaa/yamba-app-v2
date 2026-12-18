/**
 * charte-voyageur.spec.ts — R41.6 ⑥, D344
 * ========================================
 * **La fiche qui aurait parlé le 27/11.** `accepterLaDemande` n'envoyait aucun
 * corps alors que `POST /deals/:id/accept` en exige un depuis le **31/08/2026** :
 * un Voyageur ne pouvait pas accepter depuis son téléphone, et aucun contrôle ne
 * le disait.
 *
 * ── CE QU'ELLE GARDE, DANS L'ORDRE DU RISQUE ────────────────────────────────
 *   ① **l'appel envoie un corps**, et ce corps SATISFAIT le schéma Zod réel ;
 *   ② les **six engagements** sont les MÊMES MOTS que le site ;
 *   ③ **deux documents, pas trois** — les CGV lient l'Expéditeur ;
 *   ④ l'écran AFFICHE la charte avant de l'accepter, et ne peut pas accepter
 *      sans la case.
 *
 * ⚠️ Le schéma est importé via `tsconfig.spec.json`, qui déclare
 * `@packages/api-contracts` — **l'écran, lui, ne peut pas** (zod hors du bundle,
 * A223). C'est exactement l'usage prévu des DEUX programmes TypeScript.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { AcceptDealRequestSchema } from '@packages/api-contracts';
import { LEGAL_VERSIONS } from '@packages/legal/versions';

import {
  DOCUMENTS_DU_VOYAGEUR,
  ENGAGEMENTS_DU_VOYAGEUR,
  LIBELLE_DU_DOCUMENT,
} from '@/lib/charte-voyageur';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const SITE = resolve(MOBILE, '../user-ui');
const lire = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');

describe('① le téléphone peut accepter — le parcours qui était cassé', () => {
  it("le corps que l'app envoie SATISFAIT le schéma réel de la route", () => {
    /**
     * **C'est la seule fiche du dépôt qui confronte un corps de requête du
     * mobile à son schéma Zod serveur**, et c'est la dette que ce lot nomme :
     * les deux lots de parité de novembre ont mesuré ce que chaque front sait
     * LIRE, jamais ce qu'il sait ÉMETTRE.
     */
    const corps = {
      acceptedLegalVersions: {
        carrierCharter: LEGAL_VERSIONS.carrier_charter,
        transportContract: LEGAL_VERSIONS.transport_contract,
      },
    };
    expect(AcceptDealRequestSchema.safeParse(corps).success).toBe(true);
  });

  it('et le corps VIDE, lui, est bien refusé — la mesure du défaut', () => {
    // Ce que l'app envoyait : `apiFetch(..., { method: 'POST' })`, donc rien.
    // `express.json()` laisse alors `req.body` à `{}`.
    expect(AcceptDealRequestSchema.safeParse({}).success).toBe(false);
    expect(AcceptDealRequestSchema.safeParse(undefined).success).toBe(false);
  });

  it("l'appel porte un `body`, et ses versions sont LUES, jamais écrites en dur", () => {
    const api = sansCommentaires(lire(MOBILE, 'src/lib/api/my-deals.api.ts'));
    const bloc = /accepterLaDemande[\s\S]*?\n}/.exec(api)?.[0] ?? '';
    expect(bloc).toContain('body:');
    expect(bloc).toContain('acceptedLegalVersions');
    expect(bloc).toContain('LEGAL_VERSIONS.carrier_charter');
    expect(bloc).toContain('LEGAL_VERSIONS.transport_contract');
    // Une date recopiée serait juste le jour de sa copie.
    expect(bloc).not.toMatch(/['"`]\d{4}-\d{2}-\d{2}['"`]/);
  });

  it('le découpage a bien isolé CETTE fonction — contre-mesure de l’ancre', () => {
    /**
     * *Un découpage par `indexOf` doit viser une ancre qui n'existe qu'une
     * fois* (#774, #775). On vérifie donc que le bloc extrait contient la
     * fonction voulue ET PAS la suivante.
     */
    const api = sansCommentaires(lire(MOBILE, 'src/lib/api/my-deals.api.ts'));
    const bloc = /accepterLaDemande[\s\S]*?\n}/.exec(api)?.[0] ?? '';
    expect(bloc.length).toBeGreaterThan(80);
    expect(bloc).not.toContain('refuserLaDemande');
  });
});

describe('② les six engagements sont les MÊMES MOTS que le site', () => {
  const duSite = (langue: string): Record<string, string> =>
    JSON.parse(lire(SITE, `messages/${langue}/carrierDealRequest.json`)).charter;
  const duMobile = (langue: string): Record<string, string> =>
    JSON.parse(lire(MOBILE, `messages/${langue}/myDeals.json`)).detail.charter;

  it('le dépouillement trouve bien les deux blocs — contre-mesure', () => {
    for (const langue of ['fr', 'en']) {
      expect(Object.keys(duSite(langue)).length).toBeGreaterThanOrEqual(10);
      expect(Object.keys(duMobile(langue)).length).toBeGreaterThanOrEqual(10);
    }
  });

  it.each(['fr', 'en'])('en %s, les six engagements sont identiques à la lettre', (langue) => {
    /**
     * **Pas « équivalents » : identiques.** C'est un engagement juridique, et
     * *deux rédactions d'un même engagement sont deux engagements.* Même
     * doctrine que `pricing-example.ts` comparé à l'octet près (D99).
     */
    for (const cle of ENGAGEMENTS_DU_VOYAGEUR) {
      expect(duMobile(langue)[cle]).toBe(duSite(langue)[cle]);
    }
  });

  it.each(['fr', 'en'])("en %s, l'avertissement et la case le sont aussi", (langue) => {
    for (const cle of ['intro', 'disclaimer', 'acceptTitle', 'acceptContractLabel']) {
      expect(duMobile(langue)[cle]).toBe(duSite(langue)[cle]);
    }
  });

  it('la liste des engagements compte SIX entrées, et le site en affiche six', () => {
    expect(ENGAGEMENTS_DU_VOYAGEUR).toHaveLength(6);
    const composant = sansCommentaires(
      lire(SITE, 'src/components/carrier/deal/views/request/DealCarrierCharter.tsx')
    );
    for (const cle of ENGAGEMENTS_DU_VOYAGEUR) {
      expect(composant).toContain(`charter.${cle}`);
    }
  });
});

describe('③ deux documents, pas trois — les CGV lient l’Expéditeur', () => {
  it('la liste en porte exactement deux, et aucune trace de CGV', () => {
    /**
     * D344 1G. Le dictionnaire du site portait un libellé « CGV Yamba » que le
     * composant ne rendait pas : *une clé morte ne se réveille pas par principe,
     * on se demande d'abord si elle disait vrai.*
     */
    expect(DOCUMENTS_DU_VOYAGEUR).toHaveLength(2);
    expect(DOCUMENTS_DU_VOYAGEUR).not.toContain('sales_terms');
    expect(Object.keys(LIBELLE_DU_DOCUMENT).sort()).toEqual([
      'carrier_charter',
      'transport_contract',
    ]);
  });

  it('le schéma de la route n’accepte PAS un champ `salesTerms`', () => {
    // La garde côté contrat : `additionalProperties: false` le refuse.
    const avecCgv = {
      acceptedLegalVersions: {
        carrierCharter: LEGAL_VERSIONS.carrier_charter,
        transportContract: LEGAL_VERSIONS.transport_contract,
        salesTerms: LEGAL_VERSIONS.sales_terms,
      },
    };
    expect(AcceptDealRequestSchema.safeParse(avecCgv).success).toBe(false);
  });

  it('les deux clés de version existent réellement', () => {
    for (const cle of DOCUMENTS_DU_VOYAGEUR) {
      expect(LEGAL_VERSIONS[cle]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('et les libellés sont des clés LITTÉRALES, jamais interpolées', () => {
    // Leçon D179 3a : une clé calculée se type toujours et manque en silence.
    const pur = sansCommentaires(lire(MOBILE, 'src/lib/charte-voyageur.ts'));
    expect(pur).not.toMatch(/`charter\.\$\{/);
    for (const valeur of Object.values(LIBELLE_DU_DOCUMENT)) {
      expect(valeur).toMatch(/^charter\.[a-zA-Z]+$/);
    }
  });
});

describe('④ l’écran affiche la charte avant de la faire accepter', () => {
  const ecran = (): string => sansCommentaires(lire(MOBILE, 'src/app/deal/[id]/index.tsx'));

  it('il rend les six engagements depuis la liste partagée', () => {
    expect(ecran()).toContain('ENGAGEMENTS_DU_VOYAGEUR.map');
  });

  it('et il ne peut pas accepter sans la case', () => {
    /**
     * *On n'envoie pas une acceptation qu'on n'a pas affichée.* Le bouton est
     * désactivé tant que la case n'est pas cochée — comme sur le site.
     */
    const s = ecran();
    expect(s).toContain('desactive={!charteAcceptee}');
    expect(s).toContain('setCharteAcceptee');
  });

  it('les liens des documents vivent HORS de la zone qui coche', () => {
    /**
     * À l'intérieur, lire un document reviendrait à l'accepter — le défaut que
     * `CharterCheckbox` nomme depuis le lot ①. On vérifie que la liste des
     * documents est rendue APRÈS la fermeture du `Pressable` de la case.
     */
    const s = ecran();
    const fermetureCase = s.indexOf("{t('detail.charter.acceptTitle')}");
    const liens = s.indexOf('DOCUMENTS_DU_VOYAGEUR.map');
    expect(fermetureCase).toBeGreaterThan(-1);
    expect(liens).toBeGreaterThan(fermetureCase);
  });

  it('et il ouvre les documents EN NATIF, jamais sur le site', () => {
    const s = ecran();
    expect(s).toContain('router.push(`/legal/${slugDuDocument(');
    expect(s).not.toContain('Linking.openURL');
  });
});
