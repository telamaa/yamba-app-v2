/**
 * clefs-dacces.spec.ts — les clés d'accès vues du téléphone (D156, lot 1 ④)
 * =========================================================================
 * Frontière A223 : aucun rendu, aucun module natif. Trois choses tenues ici :
 *
 *   ① les décisions de la page (états, fragilité, messages) ;
 *   ② **la PARITÉ avec le site** — les deux fonctions partagées sont comparées
 *      corps à corps, le fichier du site lu avec `readFileSync` et jamais importé
 *      (D93) ; c'est la forme d'A224 lot 3 pour `getInitials` ;
 *   ③ les clés i18n CALCULÉES, invisibles à `tsc` et au contrôle i18n de la CI.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  CLES_DE_MESSAGE,
  CLE_GENERIQUE,
  CODES_DU_SERVEUR,
  cleDeMessage,
  clefFragile,
  doitAvertirDeLaFragilite,
  estUnCodeDuServeur,
  etatDeLaPage,
} from './clefs-dacces';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');

/**
 * **UN DÉTECTEUR CHERCHE DANS LE CODE, PAS DANS LE FICHIER.** Deux fiches de ce
 * fichier ont rougi sur leur propre commentaire au premier jet : celle qui
 * interdit `WebView` a trouvé le mot dans la phrase qui explique POURQUOI il est
 * absent. C'est le défaut qu'A224 lot 5 avait trouvé dans son propre détecteur,
 * et c'est la septième fois ce mois-ci qu'une fiche vise une orthographe au lieu
 * d'un usage. Le remède n'est pas de reformuler le commentaire : c'est de
 * dépouiller la source.
 */
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

/* ══ ① Les états de la page ══════════════════════════════════════════════ */

describe('etatDeLaPage — quatre états, et le quatrième a été trouvé à l’écran', () => {
  it('`null` = on ne sait pas encore', () => {
    expect(etatDeLaPage({ clefs: null, echec: false })).toBe('chargement');
  });

  it('une liste vide est un état NORMAL, qui se dit', () => {
    // *Un écran vide sans phrase se lit comme un chargement qui n'a jamais fini.*
    expect(etatDeLaPage({ clefs: [], echec: false })).toBe('vide');
  });

  it('une liste pleine se liste', () => {
    expect(etatDeLaPage({ clefs: [{}, {}], echec: false })).toBe('liste');
  });

  it('UNE LECTURE RATÉE N’EST PAS UN COMPTE SANS CLÉ — vu à l’écran le 02/12', () => {
    /**
     * La page affichait deux phrases contradictoires : « Les clés d'accès ne sont
     * pas disponibles pour l'instant. » **et** « Aucune clé d'accès sur ce
     * compte. » La seconde était fausse : on ne savait pas que le compte n'en
     * avait aucune, on savait qu'on n'avait pas pu demander.
     *
     * *« rien » et « on ne sait pas » ne sont pas le même « rien »* (D106).
     */
    expect(etatDeLaPage({ clefs: [], echec: true })).toBe('erreur');
    expect(etatDeLaPage({ clefs: null, echec: true })).toBe('erreur');
    // L'échec l'emporte même sur une liste — elle serait périmée.
    expect(etatDeLaPage({ clefs: [{}], echec: true })).toBe('erreur');
  });

  it('l’écran n’affiche l’état vide QUE sur un « vide », jamais sur une erreur', () => {
    const ecran = lire('apps/mobile/src/app/securite/index.tsx');
    expect(ecran).toContain("etat === 'vide'");
    expect(ecran).toContain('etatDeLaPage({ clefs, echec })');
  });
});

/* ══ ① La fragilité ══════════════════════════════════════════════════════ */

describe('clefFragile / doitAvertirDeLaFragilite', () => {
  it('une clé à appareil unique et non sauvegardée est fragile', () => {
    expect(clefFragile({ deviceType: 'singleDevice', backedUp: false })).toBe(true);
  });

  it('une clé synchronisée, ou sauvegardée, ne l’est pas', () => {
    expect(clefFragile({ deviceType: 'multiDevice', backedUp: true })).toBe(false);
    expect(clefFragile({ deviceType: 'singleDevice', backedUp: true })).toBe(false);
  });

  it('un `deviceType` inattendu ne devient pas fragile par accident', () => {
    expect(clefFragile({ deviceType: 'quelqueChose', backedUp: false })).toBe(false);
  });

  it('avertit quand la SEULE clé est fragile', () => {
    expect(doitAvertirDeLaFragilite([{ deviceType: 'singleDevice', backedUp: false }])).toBe(true);
  });

  it('n’avertit PAS quand une autre clé existe — un signal toujours présent n’est pas un signal', () => {
    expect(
      doitAvertirDeLaFragilite([
        { deviceType: 'singleDevice', backedUp: false },
        { deviceType: 'multiDevice', backedUp: true },
      ])
    ).toBe(false);
  });

  it('n’avertit pas sur une liste vide ni pour une clé synchronisée unique', () => {
    expect(doitAvertirDeLaFragilite([])).toBe(false);
    expect(doitAvertirDeLaFragilite([{ deviceType: 'multiDevice', backedUp: true }])).toBe(false);
  });
});

/* ══ ② LA PARITÉ AVEC LE SITE — corps à corps ════════════════════════════ */

describe('les règles partagées sont les MÊMES des deux côtés', () => {
  const SITE = 'apps/user-ui/src/lib/auth/passkeys.ts';

  /** Le corps d'une fonction, normalisé : espaces, guillemets et point-virgules
   *  ne sont pas des différences de RÈGLE. */
  const corps = (source: string, nom: string): string => {
    const debut = source.indexOf(`export function ${nom}(`);
    expect(debut).toBeGreaterThan(-1);
    const ouvrante = source.indexOf('{', source.indexOf(')', debut));
    let profondeur = 0;
    let i = ouvrante;
    for (; i < source.length; i += 1) {
      if (source[i] === '{') profondeur += 1;
      else if (source[i] === '}') {
        profondeur -= 1;
        if (profondeur === 0) break;
      }
    }
    return source
      .slice(ouvrante + 1, i)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')
      .replace(/['"]/g, "'")
      .replace(/\s+/g, '');
  };

  it.each(['clefFragile', 'doitAvertirDeLaFragilite'])('%s a le même corps que sur le site', (nom) => {
    const ici = lire('apps/mobile/src/lib/clefs-dacces.ts');
    const site = lire(SITE);
    expect(corps(ici, nom)).toBe(corps(site, nom));
  });

  it('le site porte bien ce que le téléphone N’A PAS, et la raison est écrite', () => {
    // Ce n'est PAS une copie octet pour octet, contrairement à `pricing-example.ts`,
    // `search-facets.ts` et `parcel-weight.ts` : le site porte en plus les treize
    // codes du NAVIGATEUR, l'offre de connexion et l'attribut `autocomplete`.
    const site = sansCommentaires(lire(SITE));
    const ici = lire('apps/mobile/src/lib/clefs-dacces.ts');
    for (const propreAuSite of ['CODES_DU_NAVIGATEUR', 'offreDeConnexion', 'AUTOCOMPLETE_DU_CHAMP']) {
      expect(site).toContain(propreAuSite);
      // On cherche dans le CODE : le commentaire du téléphone NOMME ces trois-là
      // pour dire qu'il ne les porte pas.
      expect(sansCommentaires(ici)).not.toContain(propreAuSite);
    }
    // …et la raison, elle, se cherche dans les COMMENTAIRES — c'est leur place.
    expect(ici).toMatch(/copie OCTET POUR OCTET/i);
  });

  it('les cinq refus du serveur sont ceux de `webauthn.service.ts`', () => {
    const service = lire('apps/auth-service/src/services/webauthn.service.ts');
    const union = /export type RefusWebAuthn =([\s\S]*?);/.exec(service);
    expect(union).not.toBeNull();
    const duServeur = [...(union as RegExpExecArray)[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
    expect(duServeur).toHaveLength(5);
    for (const code of duServeur) expect(CODES_DU_SERVEUR).toContain(code as never);
  });

  it('…plus les deux refus que seul le TÉLÉPHONE rencontre en pratique', () => {
    // `PASSKEYS_UNAVAILABLE` vient du contrôleur, `SUDO_REQUIRED` de la fenêtre
    // sudo (D65) — le site, lui, le traite par sa porte et n'en fait pas un message.
    expect(CODES_DU_SERVEUR).toContain('PASSKEYS_UNAVAILABLE');
    expect(CODES_DU_SERVEUR).toContain('SUDO_REQUIRED');
    expect(lire('apps/auth-service/src/utils/sudo.ts')).toContain('code: "SUDO_REQUIRED"');
  });
});

/* ══ ③ Jamais un identifiant technique, et les clés existent ═════════════ */

describe('cleDeMessage', () => {
  it('chaque code connu a sa phrase', () => {
    for (const code of CODES_DU_SERVEUR) expect(cleDeMessage(code)).toBe(`erreurs.${code}`);
  });

  it('un code INCONNU ne s’affiche jamais tel quel (D83)', () => {
    const cle = cleDeMessage('UN_CODE_QUE_PERSONNE_NE_CONNAIT');
    expect(cle).toBe(CLE_GENERIQUE);
    expect(cle).not.toContain('UN_CODE');
  });

  it('`null`, `undefined` et un nombre retombent sur la phrase générique', () => {
    expect(cleDeMessage(null)).toBe(CLE_GENERIQUE);
    expect(cleDeMessage(undefined)).toBe(CLE_GENERIQUE);
    expect(cleDeMessage(42)).toBe(CLE_GENERIQUE);
  });

  it('`estUnCodeDuServeur` ne se laisse pas duper par la casse', () => {
    expect(estUnCodeDuServeur('PASSKEY_UNKNOWN')).toBe(true);
    expect(estUnCodeDuServeur('passkey_unknown')).toBe(false);
  });

  it('la liste des clés couvre les sept codes plus la générique', () => {
    expect(CLES_DE_MESSAGE).toHaveLength(8);
    expect(new Set(CLES_DE_MESSAGE).size).toBe(8);
  });
});

describe('les clés CALCULÉES existent dans les DEUX dictionnaires', () => {
  const dico = (locale: 'fr' | 'en'): Record<string, any> =>
    JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`));

  const resoudre = (d: Record<string, any>, chemin: string): unknown =>
    chemin.split('.').reduce<any>((o, k) => (o === undefined || o === null ? undefined : o[k]), d.clefs);

  it.each(['fr', 'en'] as const)('%s : chacune des huit phrases de refus existe', (locale) => {
    const d = dico(locale);
    for (const cle of CLES_DE_MESSAGE) {
      expect(typeof resoudre(d, cle)).toBe('string');
      expect(String(resoudre(d, cle)).trim().length).toBeGreaterThan(0);
    }
  });

  it.each(['fr', 'en'] as const)('%s : aucune phrase ne fait lire un identifiant technique', (locale) => {
    const d = dico(locale);
    for (const cle of CLES_DE_MESSAGE) {
      expect(String(resoudre(d, cle))).not.toMatch(/PASSKEY_[A-Z_]+|SUDO_REQUIRED|CHALLENGE_EXPIRED/);
    }
  });

  it.each(['fr', 'en'] as const)('%s : les trois unités d’âge existent (clé calculée)', (locale) => {
    const d = dico(locale);
    for (const unite of ['minute', 'heure', 'jour']) {
      expect(typeof d.clefs?.age?.[unite]).toBe('string');
      expect(String(d.clefs.age[unite])).toContain('{count');
    }
  });

  it.each(['fr', 'en'] as const)('%s : les textes de l’écran sont là', (locale) => {
    const d = dico(locale);
    for (const cle of ['titre', 'voir', 'retour', 'intro', 'listeTitre', 'listeAide', 'aucune', 'jamais', 'retirer', 'retiree', 'plusAucune', 'confirmerTitre', 'confirmerCorps', 'codeTitre', 'codeIntro', 'codeConfirmer', 'codeAnnuler', 'fragile', 'ouCreer']) {
      expect(typeof d.clefs?.[cle]).toBe('string');
    }
  });

  it('les trois unités d’âge sont celles d’`ancienneteDe`, pas une liste parallèle', () => {
    const boite = lire('apps/mobile/src/lib/boite.ts');
    const union = /export type Anciennete = \{ unite: ([^;]+);/.exec(boite);
    expect(union).not.toBeNull();
    const unites = [...(union as RegExpExecArray)[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
    expect(unites.sort()).toEqual(['heure', 'jour', 'minute']);
  });
});

/* ══ Le câblage de l'écran ═══════════════════════════════════════════════ */

describe('l’écran de sécurité', () => {
  const ecran = () => lire('apps/mobile/src/app/securite/index.tsx');

  it('la route est DÉCLARÉE dans la pile racine (la leçon de D149)', () => {
    expect(lire('apps/mobile/src/app/_layout.tsx')).toContain('name="securite"');
  });

  it('Paramètres y mène, et une seule fois', () => {
    expect(lire('apps/mobile/src/app/parametres.tsx').split("router.push('/securite')")).toHaveLength(2);
  });

  it('un geste irréversible est CONFIRMÉ par le système, pas par un dessin maison (D143)', () => {
    const s = ecran();
    expect(s).toContain('Alert.alert(');
    expect(s).toContain("style: 'destructive'");
  });

  it('un 403 SUDO_REQUIRED ouvre la PORTE, il ne s’affiche pas (D83)', () => {
    const s = ecran();
    expect(s).toContain("code === 'SUDO_REQUIRED'");
    expect(s).toContain('demanderLeCodeSudo()');
    // Et le message « sudo requis » n'est jamais posé à l'écran à ce moment-là.
    const nu = sansCommentaires(s);
    const debut = nu.indexOf("code === 'SUDO_REQUIRED'");
    const branche = nu.slice(debut, nu.indexOf('} else {', debut));
    expect(branche).not.toContain('cleDeMessage(code)');
  });

  it('la longueur du code vient du COMPOSANT, pas d’un littéral parallèle', () => {
    expect(ecran()).toContain("CODE_LENGTH as LONGUEUR_DU_CODE");
    expect(ecran()).not.toMatch(/const LONGUEUR_DU_CODE = \d/);
  });

  it('`ancienneteDe` est RÉUTILISÉ, aucun formateur de date n’est recopié', () => {
    const s = ecran();
    expect(s).toContain('ancienneteDe(');
    expect(s).not.toMatch(/const (MINUTE|HEURE|JOUR) =/);
  });

  it('la page n’envoie personne sur le site (consigne permanente du 11/10)', () => {
    // Dépouillé : le commentaire d'en-tête CITE « WebView » pour dire qu'il n'y
    // en a pas, et une URL de documentation n'est pas une redirection.
    const s = sansCommentaires(ecran());
    expect(s).not.toMatch(/https?:\/\//);
    expect(s).not.toContain('WebView');
    expect(s).not.toContain('openURL');
    expect(s).not.toContain('Linking');
    // Un balayage qui ne balaye rien est vert pour la pire raison : on prouve
    // qu'on a bien lu l'écran.
    expect(s).toContain('listerMesClefs');
  });

  it('…et la phrase qui dit OÙ une clé se crée ne nomme pas Yamba comme destination', () => {
    for (const locale of ['fr', 'en'] as const) {
      const phrase = String(JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).clefs.ouCreer);
      expect(phrase).not.toMatch(/yamba\.(app|com)|site/i);
    }
  });
});
