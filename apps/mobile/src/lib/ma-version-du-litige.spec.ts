/**
 * ma-version-du-litige.spec.ts — donner sa version dans un litige (R24.6, D280)
 * ================================================================================
 * Frontière A223 : aucun rendu, aucun module natif. Cinq choses tenues ici :
 *
 *   ① la **projection** que le mobile n'avait pas — `dispute` était servi et
 *      aucun champ n'était lu (le défaut de D102, sur un dossier de médiation) ;
 *   ② les **cinq états** de ma version, et l'ordre dans lequel ils se testent ;
 *   ③ **ce que l'app ne décide pas** : ni le droit de répondre, ni le délai ;
 *   ④ **zéro nouvelle copie** des trois bornes du contrat ;
 *   ⑤ les clés i18n, dont un **pluriel ICU RENDU** — le contrôle de la CI parse
 *      les messages, il ne les rend pas, et un `#min` passerait sa vérification.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { demandeDeLApi } from './mes-demandes';
import type { PhotoLocale } from './photos';
import {
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  PHOTOS_MAX,
  etatDeMaVersion,
  reportFailureKey,
  versionEnvoyable,
} from './report-form';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
/** *On vise un usage, jamais une orthographe* — payé dix fois ce mois-ci. */

const CONTRAT = 'packages/libs/api-contracts/src/booking/booking-settlement.schema.ts';
const ECRAN = 'apps/mobile/src/app/deal/[id]/ma-version.tsx';
const DETAIL = 'apps/mobile/src/app/deal/[id]/index.tsx';
const REGLES = 'apps/mobile/src/lib/report-form.ts';

/** Une demande servie, réduite au strict nécessaire pour la projection. */
const servie = (dispute: unknown, extra: Record<string, unknown> = {}) => ({
  id: 'deal-1',
  status: 'DISPUTED',
  trip: {},
  parcel: {},
  pricing: {},
  ...(dispute === undefined ? {} : { dispute }),
  ...extra,
});

/* ══ ① LA PROJECTION QUI N'EXISTAIT PAS ══════════════════════════════════ */

describe('le litige du Voyageur est PROJETÉ — il ne l’était pas du tout', () => {
  it('un deal sans litige porte `null`, jamais un objet vide', () => {
    // *« rien » et « on ne sait pas » ne sont pas le même « rien »* (D156) : un
    // objet aux champs vides ferait afficher un bloc de médiation sur un deal
    // qui se porte bien.
    expect(demandeDeLApi(servie(undefined))?.litige).toBeNull();
    expect(demandeDeLApi(servie(null))?.litige).toBeNull();
    expect(demandeDeLApi(servie({}))?.litige).toBeNull();
    // Un dossier SANS numéro de ticket n'est pas un dossier.
    expect(demandeDeLApi(servie({ canRespond: true }))?.litige).toBeNull();
  });

  it('les sept champs du contrat arrivent jusqu’à l’écran', () => {
    const litige = demandeDeLApi(
      servie({
        ticketNumber: 'YAM-0421',
        category: 'DAMAGED',
        disputedAt: '2026-12-09T08:00:00.000Z',
        canRespond: true,
        responseDeadlineAt: '2026-12-12T08:00:00.000Z',
        respondedAt: null,
        resolution: null,
      })
    )?.litige;
    expect(litige).toEqual({
      ticket: 'YAM-0421',
      categorie: 'DAMAGED',
      ouvertLe: '2026-12-09T08:00:00.000Z',
      peutRepondre: true,
      echeance: '2026-12-12T08:00:00.000Z',
      repondueLe: null,
      decision: null,
    });
  });

  it('la décision est projetée, motif compris — le contrat dit qu’elle est lue par les DEUX parties', () => {
    const litige = demandeDeLApi(
      servie({
        ticketNumber: 'YAM-0422',
        category: 'OTHER',
        canRespond: false,
        respondedAt: '2026-12-10T09:00:00.000Z',
        resolution: {
          outcome: 'PARTIAL_REFUND',
          refundCents: 1200,
          carrierPayoutCents: 2300,
          reason: 'Colis remis en retard, dommage partiel constaté.',
          resolvedAt: '2026-12-11T10:00:00.000Z',
        },
      })
    )?.litige;
    expect(litige?.decision).toEqual({
      issue: 'PARTIAL_REFUND',
      motif: 'Colis remis en retard, dommage partiel constaté.',
      trancheeLe: '2026-12-11T10:00:00.000Z',
    });
  });

  it('une issue INCONNUE ne devient pas une décision inventée', () => {
    // *Un code qu'on ne connaît pas ne s'affiche jamais tel quel* (D83) : plutôt
    // aucune décision qu'une issue que l'écran ne saura pas nommer.
    const litige = demandeDeLApi(
      servie({ ticketNumber: 'YAM-0423', resolution: { outcome: 'UNE_AUTRE_ISSUE', reason: 'x' } })
    )?.litige;
    expect(litige?.decision).toBeNull();
  });

  it('`disputeCategory` sert de repli — le serveur le sert à part (A68)', () => {
    const litige = demandeDeLApi(
      servie({ ticketNumber: 'YAM-0424' }, { disputeCategory: 'NOT_DELIVERED' })
    )?.litige;
    expect(litige?.categorie).toBe('NOT_DELIVERED');
  });

  it('LE DOSSIER DE L’EXPÉDITEUR N’EST PAS PROJETÉ, et ce n’est pas un oubli', () => {
    // Le contrat l'écrit : « never the shipper's file » (A68). Le Voyageur voit
    // la CATÉGORIE, jamais le récit ni les photos de l'autre partie.
    const source = sansCommentaires(lire('apps/mobile/src/lib/mes-demandes.ts'));
    const bloc = source.slice(source.indexOf('function litigeDuServeur'));
    for (const interdit of ['description', 'photoUrls', 'shipperStatement', 'desiredOutcome']) {
      expect(bloc).not.toContain(interdit);
    }
    // Et le contrat porte bien cette restriction, pour que la fiche ne repose
    // pas sur ma seule mémoire.
    expect(lire(CONTRAT)).toContain("never the shipper's file");
  });

  it('le champ est REQUIS dans le type, pour qu’aucun écran ne l’oublie', () => {
    const source = lire('apps/mobile/src/lib/mes-demandes.ts');
    expect(source).toContain('litige: LitigeDuVoyageur | null;');
    expect(source).not.toContain('litige?:');
  });
});

/* ══ ② LES CINQ ÉTATS, ET LEUR ORDRE ═════════════════════════════════════ */

describe('etatDeMaVersion — cinq états, et l’ordre est la règle', () => {
  const litige = (o: Partial<{ peutRepondre: boolean; repondueLe: string | null; decision: unknown }>) => ({
    peutRepondre: false,
    repondueLe: null,
    decision: null,
    ...o,
  });

  it('« aucun litige » vient en PREMIER — c’est le cas qu’une cascade oublie', () => {
    expect(etatDeMaVersion(null)).toBe('pasDeLitige');
  });

  it('les quatre autres', () => {
    expect(etatDeMaVersion(litige({ peutRepondre: true }))).toBe('aEcrire');
    expect(etatDeMaVersion(litige({ repondueLe: '2026-12-10T09:00:00.000Z' }))).toBe('envoyee');
    expect(etatDeMaVersion(litige({ peutRepondre: false }))).toBe('plusLeTemps');
    expect(etatDeMaVersion(litige({ decision: { issue: 'REJECTED' } }))).toBe('tranchee');
  });

  it('une version DÉPOSÉE reste déposée, même l’échéance passée', () => {
    // `envoyee` passe avant `plusLeTemps` : sans cet ordre, un Voyageur qui a
    // répondu lirait « le délai est passé », c'est-à-dire qu'on lui dirait qu'il
    // n'a pas parlé.
    expect(etatDeMaVersion(litige({ peutRepondre: false, repondueLe: '2026-12-10T09:00:00.000Z' }))).toBe(
      'envoyee'
    );
  });

  it('une DÉCISION rend tout le reste sans objet', () => {
    expect(
      etatDeMaVersion(
        litige({ peutRepondre: true, repondueLe: '2026-12-10T09:00:00.000Z', decision: { issue: 'FULL_REFUND' } })
      )
    ).toBe('tranchee');
    // *Un cas particulier placé après le cas général n'est jamais atteint* — on
    // épingle l'ordre dans le fichier, pas seulement le résultat.
    const corps = /export function etatDeMaVersion[\s\S]*?\n}/.exec(lire(REGLES)) as RegExpExecArray;
    expect(corps[0].indexOf('litige === null')).toBeLessThan(corps[0].indexOf('decision'));
    expect(corps[0].indexOf('decision')).toBeLessThan(corps[0].indexOf('repondueLe'));
    expect(corps[0].indexOf('repondueLe')).toBeLessThan(corps[0].indexOf('peutRepondre'));
  });

  it('une chaîne VIDE n’est pas une date de réponse', () => {
    // Le serveur peut servir `""` sur une donnée ancienne ; une chaîne vide
    // ferait dire « ta version est enregistrée » à quelqu'un qui n'a rien écrit.
    expect(etatDeMaVersion(litige({ peutRepondre: true, repondueLe: '' }))).toBe('aEcrire');
  });
});

/* ══ ③ CE QUE L'APP NE DÉCIDE PAS ════════════════════════════════════════ */

describe('ni le droit de répondre, ni le délai ne sont recalculés', () => {
  it('AUCUN délai de 72 h n’est écrit côté mobile', () => {
    // Le délai est un PARAMÈTRE DE PLATEFORME (`dispute.responseDelayHours`,
    // D62) : *recopier un délai réglable côté client, c'est inventer une seconde
    // vérité qui ne saura jamais qu'elle a changé.*
    const source = sansCommentaires(lire(ECRAN)) + sansCommentaires(lire(REGLES)) + sansCommentaires(lire('apps/mobile/src/lib/mes-demandes.ts'));
    expect(source).not.toMatch(/\b72\b/);
    expect(source).not.toMatch(/DELAI_DE_REPONSE|RESPONSE_DELAY|HEURES_POUR_REPONDRE/i);
    // Et le serveur, lui, le lit bien dans les paramètres.
    expect(lire('apps/deal-service/src/services/deal-mediation.service.ts')).toContain(
      '"dispute.responseDelayHours"'
    );
  });

  it('`peutRepondre` est LU, jamais déduit d’une date', () => {
    const source = sansCommentaires(lire('apps/mobile/src/lib/mes-demandes.ts'));
    const bloc = source.slice(source.indexOf('function litigeDuServeur'));
    expect(bloc).toContain('brut.canRespond === true');
    expect(bloc).not.toContain('Date.now()');
    expect(bloc).not.toContain('new Date(');
  });

  it('la règle d’état ne lit AUCUNE horloge', () => {
    const corps = /export function etatDeMaVersion[\s\S]*?\n}/.exec(lire(REGLES)) as RegExpExecArray;
    expect(corps[0]).not.toContain('Date');
    expect(corps[0]).not.toContain('now');
  });

  it('l’écran de dépôt ne lit AUCUNE horloge non plus', () => {
    expect(sansCommentaires(lire(ECRAN))).not.toContain('Date.now()');
  });

  it('et le contrat dit bien que le front REFLÈTE', () => {
    expect(lire(CONTRAT)).toContain('the front reflects, never decides');
  });
});

/* ══ ④ ZÉRO NOUVELLE COPIE DES TROIS BORNES ══════════════════════════════ */

describe('les trois bornes viennent du contrat, par un seul domicile', () => {
  it('les valeurs du mobile sont celles du contrat', () => {
    const contrat = lire(CONTRAT);
    const nombre = (nom: string) => {
      const m = new RegExp(`export const ${nom} = (\\d+);`).exec(contrat);
      expect(m).not.toBeNull();
      return Number((m as RegExpExecArray)[1]);
    };
    expect(nombre('DISPUTE_MIN_DESCRIPTION_LENGTH')).toBe(DESCRIPTION_MIN_LENGTH);
    expect(nombre('DISPUTE_MAX_DESCRIPTION_LENGTH')).toBe(DESCRIPTION_MAX_LENGTH);
    expect(nombre('DISPUTE_PHOTOS_MAX')).toBe(PHOTOS_MAX);
  });

  it('L’ÉCRAN NE REDÉCLARE AUCUN DES TROIS NOMBRES', () => {
    // *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain("from '@/lib/report-form'");
    expect(s).not.toMatch(/const\s+(MIN|MAX)_[A-Z_]*\s*=\s*\d/);
    expect(s).not.toMatch(/=\s*(50|2000)\b/);
    expect(s).not.toMatch(/const\s+\w*PHOTOS?\w*\s*=\s*5\b/);
  });

  it('LE SITE, LUI, LES A RECOPIÉS — défaut nommé, non corrigé ici', () => {
    // Deuxième copie, alignée par rien. Le mobile aurait été la troisième.
    // *On ne corrige pas l'autre front dans un lot qui n'y touche pas, mais on
    // l'écrit, sinon personne ne le saura.* Cette fiche le CONSTATE : le jour
    // où le site importera le contrat, elle rougira et on supprimera la dette.
    const carte = lire('apps/user-ui/src/components/carrier/deal/views/settled/DisputeStatementCard.tsx');
    expect(carte).toMatch(/const MIN_LENGTH = 50;/);
    expect(carte).toMatch(/const MAX_LENGTH = 2000;/);
    expect(carte).toMatch(/const MAX_PHOTOS = 5;/);
  });

  it('les photos partent dans LE DOSSIER DU SITE, pas dans un dossier parallèle', () => {
    // « deux dossiers ImageKit pour la même preuve rendraient une moitié des
    // réservations illisible selon le front qui les a créées. »
    expect(sansCommentaires(lire(ECRAN))).toContain('uploadDisputePhoto');
    expect(lire('apps/mobile/src/lib/api/upload.api.ts')).toContain("FOLDER_DISPUTE = '/deals/dispute'");
    expect(lire('apps/user-ui/src/components/carrier/deal/views/settled/DisputeStatementCard.tsx')).toContain(
      '"/deals/dispute"'
    );
  });
});

describe('versionEnvoyable — deux conditions, aucune nouvelle', () => {
  /**
   * **MON PREMIER JET ÉCRIVAIT `enVol` ET `echec`, AVEC UN `as never` AU BOUT.**
   * Le type réel (`PhotoLocale`) porte `uploading` et `errorCode` — et le cast
   * a fait taire le compilateur exactement là où il avait raison. *Un cast dans
   * un jeu d'essai cache précisément l'écart que la fiche existe pour
   * attraper* : le test passait un objet que le code de production ne verra
   * jamais, et aurait pu rester vert sur une règle fausse.
   */
  const photo = (url: string | null, uploading = false): PhotoLocale => ({
    id: url ?? 'en-vol',
    uri: 'file://x',
    uploading,
    url,
    errorCode: null,
  });

  it('le texte doit atteindre le minimum, APRÈS découpe des blancs', () => {
    expect(versionEnvoyable('a'.repeat(DESCRIPTION_MIN_LENGTH), [])).toBe(true);
    expect(versionEnvoyable('a'.repeat(DESCRIPTION_MIN_LENGTH - 1), [])).toBe(false);
    // Des espaces ne sont pas un récit : le contrat trime avant de mesurer, donc
    // compter les espaces donnerait un bouton actif et un refus 400.
    expect(versionEnvoyable(` ${'a'.repeat(DESCRIPTION_MIN_LENGTH - 1)} `, [])).toBe(false);
  });

  it('aucune photo ne doit être EN VOL', () => {
    // `POST …/statement` n'accepte que des URL : un téléversement en cours
    // enverrait un tableau incomplet, et la preuve manquerait au dossier.
    const assez = 'a'.repeat(DESCRIPTION_MIN_LENGTH);
    expect(versionEnvoyable(assez, [photo('https://ik/1.jpg')])).toBe(true);
    expect(versionEnvoyable(assez, [photo(null, true)])).toBe(false);
  });
});

describe('reportFailureKey — une table de refus pour les DEUX formulaires', () => {
  it('`CARRIER_ONLY` dit la même chose que `SHIPPER_ONLY`', () => {
    // *Deux phrases pour un seul sens, c'est une divergence qui attend son
    // heure.* Les deux refus disent « ce n'est pas à toi de faire ce geste ici ».
    expect(reportFailureKey('CARRIER_ONLY', 403)).toBe('conflict');
    expect(reportFailureKey('SHIPPER_ONLY', 403)).toBe('conflict');
    expect(reportFailureKey('TRANSITION_NOT_ALLOWED', 409)).toBe('conflict');
  });

  it('un code inconnu ne s’affiche jamais tel quel (D83)', () => {
    expect(reportFailureKey('UN_CODE_QUE_PERSONNE_NE_CONNAIT', 500)).toBe('generic');
    expect(reportFailureKey(null, 400)).toBe('validation');
  });

  it('et le serveur pose bien `CARRIER_ONLY` sur CETTE route', () => {
    const service = lire('apps/deal-service/src/services/deal-mediation.service.ts');
    const bloc = service.slice(service.indexOf('async respond('), service.indexOf('resolveDisputeUnlocked'));
    expect(bloc).toContain('code: "CARRIER_ONLY"');
    expect(lire('apps/deal-service/src/routes/deal.routes.ts')).toContain(
      'router.post("/deals/:id/dispute/statement", isAuthenticated, dealMediation.respond)'
    );
  });
});

/* ══ ⑤ LE CÂBLAGE ET LES MOTS ════════════════════════════════════════════ */

describe('le câblage des deux écrans', () => {
  it('la pile `deal/` n’ÉNUMÈRE pas ses écrans — un fichier suffit', () => {
    // Contrairement à la pile racine (D149), `deal/_layout.tsx` rend un `Stack`
    // nu : un nouveau fichier y est déclaré par sa seule existence. *Une fiche
    // qui exigerait ici une déclaration explicite serait fausse* — on épingle la
    // raison, pas une habitude.
    const layout = lire('apps/mobile/src/app/deal/_layout.tsx');
    expect(layout).not.toContain('Stack.Screen');
    expect(lire('apps/mobile/src/app/_layout.tsx')).toContain('<Stack.Screen name="deal" />');
  });

  it('le détail du deal est la SEULE porte vers l’écran de dépôt', () => {
    expect(sansCommentaires(lire(DETAIL)).split("router.push(`/deal/${demande.id}/ma-version`)")).toHaveLength(2);
  });

  it('la porte n’apparaît QUE sur l’état `aEcrire`', () => {
    // *Un bouton qui mène à un refus connu d'avance n'est pas un bouton, c'est
    // un piège* : sur `envoyee`, `plusLeTemps` ou `tranchee`, le serveur
    // refuserait.
    const s = sansCommentaires(lire(DETAIL));
    const bloc = s.slice(s.indexOf("etatDuLitige === 'aEcrire'"));
    expect(bloc.indexOf('ma-version')).toBeGreaterThan(-1);
    expect(bloc.indexOf('ma-version')).toBeLessThan(bloc.indexOf('</Section>'));
  });

  it('le bloc du litige ne s’affiche pas sur un deal qui se porte bien', () => {
    expect(sansCommentaires(lire(DETAIL))).toContain('demande.litige !== null &&');
  });

  it('l’état vient de la règle PURE, il n’est pas refait dans l’écran', () => {
    const s = sansCommentaires(lire(DETAIL));
    expect(s).toContain('etatDeMaVersion(demande.litige)');
    expect(s).not.toMatch(/canRespond|respondedAt/);
  });

  it('un envoi réussi ne redevient JAMAIS un formulaire', () => {
    // *Un formulaire réaffiché après un envoi réussi invite à l'envoyer deux
    // fois* — et le serveur refuserait le second (`TRANSITION_NOT_ALLOWED`).
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain('setTicket(resultat.ticketNumber)');
    expect(s).toContain('ticket !== null ?');
  });

  it('un visiteur voit la PORTE, jamais le contenu — et il a une sortie (D104)', () => {
    const s = lire(ECRAN);
    expect(s).toContain('<IdentityGate destination="activity" onDismiss={() => revenir()}>');
    // La même destination que le détail dont on arrive : *deux écrans d'un même
    // parcours ne renvoient pas à deux endroits.*
    expect(lire(DETAIL)).toContain('<IdentityGate destination="activity"');
  });

  it('un refus de permission reste une Alert, pas un message d’écran (D211)', () => {
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain('Alert.alert(');
    expect(s).toContain('permissionRefusee');
  });
});

describe('les mots, dans les deux langues', () => {
  const dico = (locale: 'fr' | 'en') =>
    JSON.parse(lire(`apps/mobile/messages/${locale}/myDeals.json`));

  it.each(['fr', 'en'] as const)('%s : les SIX catégories du contrat ont leur phrase', (locale) => {
    // Clés CALCULÉES (`litige.categories.${code}`) : invisibles à `tsc`, et le
    // contrôle i18n de la CI compare FR et EN entre EUX. *Une clé absente fait
    // lire le CHEMIN de la clé au membre* (D83).
    const contrat = lire('packages/libs/api-contracts/src/booking/booking.enums.ts');
    const bloc = /export const DISPUTE_CATEGORIES = \[([\s\S]*?)\]/.exec(contrat) as RegExpExecArray;
    const codes = [...bloc[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
    expect(codes).toHaveLength(6);
    const d = dico(locale);
    for (const code of codes) {
      expect(typeof d.litige?.categories?.[code]).toBe('string');
      expect(String(d.litige.categories[code])).not.toContain(code);
    }
  });

  it.each(['fr', 'en'] as const)('%s : les TROIS issues du contrat ont leur phrase', (locale) => {
    const bloc = /DisputeResolutionOutcomeSchema = z\s*\n?\s*\.enum\(\[([^\]]*)\]\)/.exec(lire(CONTRAT));
    expect(bloc).not.toBeNull();
    const issues = [...(bloc as RegExpExecArray)[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
    expect(issues.sort()).toEqual(['FULL_REFUND', 'PARTIAL_REFUND', 'REJECTED']);
    const d = dico(locale);
    for (const issue of issues) expect(typeof d.litige?.issues?.[issue]).toBe('string');
  });

  it.each(['fr', 'en'] as const)('%s : les quatre clés de refus existent', (locale) => {
    const d = dico(locale);
    for (const cle of ['conflict', 'categoryRefused', 'validation', 'generic']) {
      expect(typeof d.version?.erreurs?.[cle]).toBe('string');
    }
  });

  it.each(['fr', 'en'] as const)('%s : les trois codes d’échec de téléversement existent', (locale) => {
    const d = dico(locale);
    for (const code of ['INVALID_TYPE', 'TOO_LARGE', 'FAILED']) {
      expect(typeof d.version?.photos?.errors?.[code]).toBe('string');
    }
  });

  it.each(['fr', 'en'] as const)('%s : le pluriel ne COLLE pas le nombre à du texte', (locale) => {
    /**
     * **LE PREMIER JET DE CETTE CLÉ ÉTAIT CASSÉ, ET LA CI NE L'AURAIT PAS VU.**
     * J'avais écrit `(minimum #min)` : dans un `plural`, `#` EST le nombre, donc
     * le rendu disait « minimum 50min ». `scripts/check-i18n-messages.mjs`
     * PARSE les messages — il ne les REND pas — et un message faux qui parse
     * passe sa vérification. *Un contrôle qui vérifie la forme ne dit rien du
     * résultat.*
     *
     * ── POURQUOI CETTE FICHE NE REND PAS LE MESSAGE, ET C'EST ASSUMÉ ─────────
     * Le rendre serait plus fort. `intl-messageformat` est installé — mais
     * publié en **ESM**, et ce harnais n'exempte de transformation qu'UN seul
     * paquet (`@expo-google-fonts`), « volontairement nommé plutôt que couvert
     * par un motif large ». L'exempter lui et sa chaîne `@formatjs/*`
     * élargirait une frontière décidée pour tout le dépôt, au bénéfice d'une
     * fiche. *On ne grossit pas le harnais pour une règle : on vise la règle.*
     *
     * Ce qui est donc visé est **la classe de défaut**, précisément : dans un
     * `plural`, un `#` suivi d'une lettre colle le nombre à du texte, et un
     * second argument se référence avec des accolades.
     */
    const message = String(dico(locale).version.champManque);
    expect(message).toContain('plural');
    // Le défaut exact du premier jet : `#min`, `#max`, `#kg`…
    expect(message).not.toMatch(/#[A-Za-z]/);
    // Le second argument est bien référencé comme un argument.
    expect(message).toContain('{min}');
    // Et il n'est pas écrit comme s'il était le nombre du pluriel.
    expect(message).not.toContain('#{min}');
  });

  it.each(['fr', 'en'] as const)('%s : le singulier et le pluriel diffèrent vraiment', (locale) => {
    const message = String(dico(locale).version.champManque);
    expect(message).toContain('plural');
    expect(message).toContain('one {');
    expect(message).toContain('other {');
  });

  it.each(['fr', 'en'] as const)('%s : les textes des deux écrans sont là', (locale) => {
    const d = dico(locale);
    for (const cle of ['titre', 'ticket', 'motifInconnu', 'echeance', 'donnerMaVersion', 'envoyee', 'plusLeTemps']) {
      expect(typeof d.litige?.[cle]).toBe('string');
    }
    for (const cle of [
      'titre', 'retour', 'intro', 'aide', 'champTitre', 'champExemple', 'champOk', 'champPlein',
      'photosTitre', 'photosAide', 'photosEnVol', 'envoyer', 'envoiEnCours', 'envoyeeTitre',
      'envoyeeCorps', 'retourAuDeal',
    ]) {
      expect(typeof d.version?.[cle]).toBe('string');
      expect(String(d.version[cle]).trim().length).toBeGreaterThan(0);
    }
    // Les deux confirmations NOMMENT le dossier : « c'est enregistré » sans
    // numéro ne donne rien à citer en cas de question.
    expect(String(d.version.envoyeeCorps)).toContain('{ticket}');
    expect(String(d.litige.ticket)).toContain('{ticket}');
  });

  it.each(['fr', 'en'] as const)('%s : aucune phrase ne fait lire un identifiant technique', (locale) => {
    const d = dico(locale);
    const toutes = [
      ...Object.values(d.litige.categories),
      ...Object.values(d.litige.issues),
      ...Object.values(d.version.erreurs),
    ].map(String);
    for (const phrase of toutes) {
      expect(phrase).not.toMatch(/[A-Z]{3,}_[A-Z_]+/);
    }
  });
});
