/**
 * accuses-sur-le-site.spec.ts — le site affiche ce que le serveur sert (D189)
 * ============================================================================
 * **CE QUE CES FICHES GARDENT, et la première est la plus utile des trois lots.**
 *
 * ① **LA PARITÉ DE RÈGLE** : les deux fronts lisent le MÊME module, et aucun
 *    n'en garde de copie. C'est la seule chose qui ne peut pas diverger — *une
 *    projection peut différer d'un front à l'autre, un classement non* (D180).
 * ② **AUCUNE REQUÊTE AJOUTÉE** : le signalement se greffe sur le sondage qui
 *    existe, des deux côtés.
 * ③ **LA MÉMOIRE N'AVANCE QU'AU SUCCÈS**, et sa FORME diffère du téléphone pour
 *    une raison écrite — pas par négligence.
 * ④ **LE MOT, JAMAIS SEULEMENT LA TEINTE.**
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  apresUnLotAccepte,
  etatDeRemise,
  lotsASignaler,
  type FilASignaler,
} from '@packages/accuses-de-lecture/etats';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const SITE = resolve(__dirname, '../..');
const MOBILE = resolve(SITE, '../mobile');
const RACINE = resolve(SITE, '../..');
const lire = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');

const FIL = '64b00000000000000000f001';

describe('① la parité : une seule règle, lue par les DEUX fronts', () => {
  it('le module partagé est PUR — quatre harnais doivent le charger', () => {
    /**
     * Celui du `message-service`, les deux des fronts (`node`, A223/A224) et le
     * `tsconfig` de Metro. *Quand un harnais ne peut pas charger ton code, il te
     * dit où est la frontière : on déplace le code, pas la frontière* (D102).
     */
    const module = lire(RACINE, 'packages/libs/accuses-de-lecture/etats.ts');
    expect(module).not.toMatch(/^import /m);
    expect(module).not.toMatch(/\brequire\(/);
  });

  it('les deux fronts l’IMPORTENT, et aucun n’en garde de copie', () => {
    const site = sansCommentaires(lire(SITE, 'src/components/dashboard/messages/ConversationThread.tsx'));
    const phone = sansCommentaires(lire(MOBILE, 'src/app/conversation/[id].tsx'));
    for (const source of [site, phone]) {
      expect(source).toContain('accuses-de-lecture/etats');
      expect(source).toContain('etatDeRemise(');
      // Aucune réécriture locale de la règle.
      expect(source).not.toMatch(/function etatDeRemise/);
      expect(source).not.toMatch(/luJusquA\s*&&\s*creeA/);
    }
  });

  it('et les deux CONSTITUENT leur lot avec la même fonction', () => {
    const site = sansCommentaires(lire(SITE, 'src/hooks/useSignalerLaRemise.ts'));
    const phone = sansCommentaires(lire(MOBILE, 'src/lib/accuses-en-attente.ts'));
    for (const source of [site, phone]) {
      expect(source).toContain('lotsASignaler(');
      expect(source).toContain('apresUnLotAccepte(');
      expect(source).not.toMatch(/function lotsASignaler/);
    }
  });

  it('la règle elle-même garde son comportement, mot pour mot', () => {
    // Éprouvée ici aussi : *une égalité de fichiers n'est pas un comportement*
    // (le constat d'A224 qui a fait préférer le paquet à la duplication).
    const marqueurs = { luJusquA: '2026-12-04T14:35:00.000Z', distribueJusquA: '2026-12-04T14:32:00.000Z' };
    const mien = { creeA: '2026-12-04T14:30:00.000Z', deMoi: true };
    expect(etatDeRemise(mien, marqueurs)).toBe('lu');
    expect(etatDeRemise({ ...mien, deMoi: false }, marqueurs)).toBeNull();
    expect(etatDeRemise(mien, { luJusquA: null, distribueJusquA: null })).toBe('envoye');
    // `lu` l'emporte sur `distribue` : un indicateur ne recule jamais.
    expect(etatDeRemise(mien, { luJusquA: marqueurs.luJusquA, distribueJusquA: null })).toBe('lu');
  });
});

describe('② aucune requête ajoutée, des deux côtés', () => {
  it('le crochet du site n’ouvre AUCUN minuteur', () => {
    /**
     * `useConversations` sonde déjà toutes les vingt secondes. *Ajouter un
     * sondage pour savoir ce qu'un sondage existant dit déjà serait une facture
     * de réseau pour rien.*
     */
    const crochet = sansCommentaires(lire(SITE, 'src/hooks/useSignalerLaRemise.ts'));
    expect(crochet).not.toContain('setInterval');
    expect(crochet).not.toContain('refetchInterval');
  });

  it('et le téléphone non plus — la même propriété, vérifiée des deux côtés', () => {
    const liste = sansCommentaires(lire(MOBILE, 'src/app/(tabs)/messages.tsx'));
    expect([...liste.matchAll(/setInterval\(/g)]).toHaveLength(1);
  });

  it('le site se greffe sur `useConversations`, dans la section Messages', () => {
    const section = sansCommentaires(lire(SITE, 'src/components/dashboard/sections/Messages.tsx'));
    expect(section).toContain('useSignalerLaRemise(data?.items)');
  });

  it('et PAS dans l’en-tête, qui sonde la même liste partout', () => {
    /**
     * Deux montages signaleraient deux fois — sans dommage, l'écriture étant
     * monotone, mais pour rien. Et *« distribué » veut dire quelque chose de
     * plus honnête quand c'est l'écran des messages qui l'affirme qu'une
     * pastille d'arrière-plan.*
     */
    const entete = sansCommentaires(lire(SITE, 'src/components/layout/Header.tsx'));
    expect(entete).not.toContain('useSignalerLaRemise');
  });
});

describe('③ la mémoire n’avance qu’au succès — et sa forme a une raison', () => {
  const crochet = (): string => sansCommentaires(lire(SITE, 'src/hooks/useSignalerLaRemise.ts'));

  it('elle est adoptée APRÈS la réponse, jamais avant', () => {
    const s = crochet();
    const envoi = s.slice(s.indexOf('void submitReceipts'));
    expect(envoi.length).toBeGreaterThan(120);
    // L'adoption est dans le `.then`, donc après.
    expect(envoi.indexOf('.then(')).toBeLessThan(envoi.indexOf('apresUnLotAccepte'));
    expect(envoi).toContain('.catch(');
  });

  it('un verrou empêche deux battements de se chevaucher', () => {
    const s = crochet();
    expect(s).toContain('if (envoiEnCours.current) return;');
    expect(s).toContain('envoiEnCours.current = false');
  });

  it('c’est un `useRef`, PAS une mémoire de module — et la raison est écrite', () => {
    /**
     * **La seule différence de forme avec le téléphone.** Le téléphone a un
     * registre d'oubli (D170) ; le site fait `queryClient.clear()`, exhaustif
     * pour le cache mais **sans registre pour les mémoires de module**. Une
     * mémoire de module y survivrait donc à une déconnexion sans que rien ne le
     * sache. *La forme d'une mémoire dépend de ce qui l'efface.*
     */
    const s = crochet();
    expect(s).toContain('useRef(new Map<string, string>())');
    // Aucune variable de module : la vérification porte sur la FORME.
    expect(s).not.toMatch(/^let [a-zA-Z]+ = new Map/m);
  });

  it('et le FAIT sur lequel ce choix repose est vérifié, pas seulement écrit', () => {
    /**
     * **MA PREMIÈRE VERSION TESTAIT UN COMMENTAIRE** : elle cherchait
     * `queryClient.clear()` dans le crochet, où il n'apparaît que dans la prose
     * qui explique la décision. Verte, et sans valeur.
     *
     * Le choix du `useRef` repose sur un fait : **le site vide tout le cache et
     * n'a pas de registre de mémoires**. C'est CE fait qu'il faut éprouver — le
     * jour où le site se dote d'un registre, cette fiche doit faire rouvrir la
     * question.
     */
    const nettoyage = sansCommentaires(lire(SITE, 'src/lib/nettoyage-de-session.ts'));
    expect(nettoyage).toContain('.clear()');
    // Aucun registre d'oubli côté site : s'il en apparaît un, on revoit la forme.
    expect(nettoyage).not.toContain('enregistrerUnOubli');
  });

  it('`apresUnLotAccepte` ne mute pas la table reçue — l’ordre reste VISIBLE', () => {
    const entree = new Map<string, string>();
    const fil: FilASignaler = {
      id: FIL,
      dernierMessage: { creeA: '2026-12-04T12:00:00.000Z', deMoi: false },
      vivant: true,
    };
    apresUnLotAccepte([fil], [FIL], entree);
    expect([...entree.keys()]).toEqual([]);
    // Et un fil clos n'entre pas dans le lot.
    expect(lotsASignaler([{ ...fil, vivant: false }], new Map()).delivered).toEqual([]);
  });
});

describe('④ l’indicateur : sur MA bulle, et le mot jamais seulement la teinte', () => {
  const fil = (): string => sansCommentaires(lire(SITE, 'src/components/dashboard/messages/ConversationThread.tsx'));

  it('l’état se calcule avec `deMoi: mine`', () => {
    expect(fil()).toContain('etatDeRemise({ creeA: m.createdAt, deMoi: mine }, marqueurs)');
  });

  it('chaque icône porte un `aria-label` — la teinte n’est jamais seule', () => {
    /**
     * *Un indicateur qui ne se lit qu'à sa couleur est déjà un défaut
     * d'accessibilité.* Le libellé vient du dictionnaire, par une clé CALCULÉE
     * — d'où la fiche ⑤ qui vérifie que les cinq existent.
     */
    const s = fil();
    const indicateur = s.slice(s.indexOf('function IndicateurDeRemise'), s.indexOf('export default function'));
    expect(indicateur.length).toBeGreaterThan(200);
    expect([...indicateur.matchAll(/aria-label=\{libelle\}/g)].length).toBeGreaterThanOrEqual(4);
    expect([...indicateur.matchAll(/role="img"/g)].length).toBeGreaterThanOrEqual(4);
  });

  it('la teinte de « Lu » est un JETON, pas un littéral', () => {
    const s = fil();
    const indicateur = s.slice(s.indexOf('function IndicateurDeRemise'), s.indexOf('export default function'));
    expect(indicateur).toContain('text-teal-700');
    expect(indicateur).not.toMatch(/#[0-9a-fA-F]{6}/);
  });

  it('l’union est TOTALE : les cinq états ont une branche', () => {
    const s = fil();
    const indicateur = s.slice(s.indexOf('function IndicateurDeRemise'), s.indexOf('export default function'));
    for (const etat of ['envoye', 'distribue', 'lu', 'echec']) expect(indicateur).toContain(etat);
    expect(indicateur).toContain('Clock');
  });

  it('le détail s’ajoute à l’infobulle QUI EXISTE — un geste, trois faits', () => {
    /**
     * D173 avait posé `title=` sur l'heure relative. Les deux lignes s'y
     * ajoutent, exactement comme l'appui long du téléphone (D188).
     */
    const s = fil();
    expect(s).toContain('t("accuses.distribueA"');
    expect(s).toContain('t("accuses.luA"');
    expect(s).toContain('t("heure.exacte"');
    // Et il n'y a qu'UNE infobulle sur la bulle : pas de second affichage.
    const bulle = s.slice(s.indexOf('const etat = etatDeRemise'), s.indexOf('{!mine && ('));
    expect([...bulle.matchAll(/title=\{/g)]).toHaveLength(1);
  });
});

describe('⑤ les libellés existent dans les DEUX langues', () => {
  const dico = (langue: string) =>
    JSON.parse(lire(SITE, `messages/${langue}/messaging.json`)) as Record<string, Record<string, unknown>>;

  it('les deux lignes du détail et les cinq états', () => {
    for (const langue of ['fr', 'en']) {
      const a = dico(langue).accuses as { distribueA: string; luA: string; etat: Record<string, string> };
      expect(a.distribueA).toContain('{heure}');
      expect(a.luA).toContain('{heure}');
      for (const etat of ['en-cours', 'envoye', 'distribue', 'lu', 'echec']) {
        expect(typeof a.etat[etat]).toBe('string');
        expect(a.etat[etat].trim()).not.toBe('');
      }
    }
  });

  it('les clés CALCULÉES existent — l’angle mort que D83 a nommé', () => {
    /**
     * `t(`accuses.etat.${etat}`)` est construite : ni `tsc`, ni le contrôle i18n
     * de la CI (il compare FR et EN entre EUX), ni le harnais ne verrait son
     * absence. Le membre lirait le CHEMIN de la clé.
     */
    for (const langue of ['fr', 'en']) {
      const etats = (dico(langue).accuses as { etat: Record<string, string> }).etat;
      expect(Object.keys(etats).sort()).toEqual(['distribue', 'echec', 'en-cours', 'envoye', 'lu'].sort());
    }
  });

  it('et les DEUX fronts emploient les mêmes CLÉS — sinon la parité est de façade', () => {
    /**
     * Les textes peuvent différer (ils sont traduits séparément) ; **les clés
     * non**. Une clé qui diverge ferait afficher le chemin sur un front et le
     * mot sur l'autre, et personne ne le verrait avant la recette.
     */
    const dicoMobile = JSON.parse(lire(MOBILE, 'messages/fr/messaging.json')) as Record<string, Record<string, unknown>>;
    const site = dico('fr').accuses as { etat: Record<string, string> };
    const phone = dicoMobile.accuses as { etat: Record<string, string> };
    expect(Object.keys(phone.etat).sort()).toEqual(Object.keys(site.etat).sort());
  });
});
