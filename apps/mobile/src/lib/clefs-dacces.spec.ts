/**
 * clefs-dacces.spec.ts — les clés d'accès vues du téléphone (D156, lot 1 ④)
 * =========================================================================
 * Frontière A223 : aucun rendu, aucun module natif. Trois choses tenues ici :
 *
 *   ① les décisions de la page (états, fragilité, messages) ;
 *   ② **la PARITÉ avec le site** — les deux fonctions partagées sont comparées
 *      corps à corps, le fichier du site lu avec `readFileSync` et jamais importé
 *      (D93) ; c'est la forme d'A224 lot 3 pour `getInitials` ;
 *   ③ les clés i18n CALCULÉES, invisibles à `tsc` et au contrôle i18n de la CI ;
 *   ④ **R24.8 / D278 — le RENOMMAGE**, dont la règle de nom est confrontée au
 *      serveur (`webauthn.rules.ts`), lu lui aussi au `readFileSync`.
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
  demandeLaFenetreSudo,
  estUnCodeDuServeur,
  etatDeLaPage,
  leNomChange,
  NOM_LONGUEUR_MAXIMALE,
  nomEnvoyable,
  nomNormalise,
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

  it('…plus les TROIS refus qui ne viennent pas du service', () => {
    // `PASSKEYS_UNAVAILABLE` et `MISSING_FIELDS` viennent du CONTRÔLEUR,
    // `SUDO_REQUIRED` de la fenêtre sudo (D65). Aucun des trois n'est dans
    // `RefusWebAuthn` : les chercher là aurait conclu qu'ils n'existent pas.
    expect(CODES_DU_SERVEUR).toContain('PASSKEYS_UNAVAILABLE');
    expect(CODES_DU_SERVEUR).toContain('SUDO_REQUIRED');
    expect(CODES_DU_SERVEUR).toContain('MISSING_FIELDS');
    expect(lire('apps/auth-service/src/utils/sudo.ts')).toContain('code: "SUDO_REQUIRED"');
    // Et celui-là est bien posé par la route de RENOMMAGE, pas ailleurs.
    const ctrl = lire('apps/auth-service/src/controller/webauthn.controller.ts');
    const bloc = ctrl.slice(ctrl.indexOf('renameMyPasskey'), ctrl.indexOf('revokeMyPasskey'));
    expect(bloc).toContain('code: "MISSING_FIELDS"');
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

  it('la liste des clés couvre les huit codes plus la générique', () => {
    // **CE CHIFFRE A BOUGÉ AVEC R24.8, ET C'EST LA FICHE QUI L'A DIT.**
    // `MISSING_FIELDS` est entré dans la table : il vient du CONTRÔLEUR
    // (`renameMyPasskey` refuse un nom blanc), pas du service. Une fiche qui
    // compte est exactement ce qui transforme un ajout silencieux en décision.
    expect(CODES_DU_SERVEUR).toHaveLength(8);
    expect(CLES_DE_MESSAGE).toHaveLength(9);
    expect(new Set(CLES_DE_MESSAGE).size).toBe(9);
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

/* ══ ④ R24.8 / D278 — RENOMMER UNE CLÉ ══════════════════════════════════ */

describe('nomNormalise — le nom TEL QUE LE SERVEUR L’ÉCRIRA', () => {
  it('coupe les bords et ramène les suites d’espaces à un seul', () => {
    expect(nomNormalise('  Mon iPhone  ')).toBe('Mon iPhone');
    expect(nomNormalise('Mon    iPhone')).toBe('Mon iPhone');
    // Une tabulation et un retour à la ligne sont des espaces : un nom collé
    // depuis un gestionnaire de mots de passe en porte.
    expect(nomNormalise('Mon\tiPhone\n13')).toBe('Mon iPhone 13');
  });

  it('TRONQUE à 60 au lieu de refuser — parce que c’est ce que fait le serveur', () => {
    const long = 'x'.repeat(80);
    expect(nomNormalise(long)).toHaveLength(60);
    // Et la troncature n'invente rien : ce sont les 60 PREMIERS caractères.
    expect(nomNormalise(long + 'FIN')).toBe('x'.repeat(60));
  });

  it('est IDEMPOTENT — le renormaliser ne le change plus', () => {
    // Sans quoi `leNomChange` pourrait répondre « oui » deux fois de suite sur
    // le même nom, et la page afficherait « renommée » sans que rien ne bouge.
    for (const brut of ['  a  b ', 'x'.repeat(70), '', 'Mon iPhone']) {
      expect(nomNormalise(nomNormalise(brut))).toBe(nomNormalise(brut));
    }
  });

  it('un nom entièrement blanc devient vide, et ne devient pas un espace', () => {
    expect(nomNormalise('   ')).toBe('');
    expect(nomNormalise('\t\n ')).toBe('');
  });
});

describe('nomNormalise a la MÊME règle que le serveur', () => {
  const REGLES = 'apps/auth-service/src/lib/webauthn.rules.ts';

  it('la borne de 60 vient du serveur, elle n’est pas un littéral parallèle', () => {
    const serveur = lire(REGLES);
    const borne = /export const LONGUEUR_MAX_DU_NOM = (\d+);/.exec(serveur);
    expect(borne).not.toBeNull();
    expect(Number((borne as RegExpExecArray)[1])).toBe(NOM_LONGUEUR_MAXIMALE);
  });

  it('le nettoyage est le même : bords, espaces multiples, troncature', () => {
    // **On compare les OPÉRATIONS, pas les corps**, et la raison est écrite :
    // `nomDeLaClef` prend un DÉFAUT en second argument (un nom blanc retombe sur
    // l'ancien nom), ce que le client n'a pas à faire — il connaît déjà le nom
    // courant. Comparer les corps aurait donc rougi sur une différence VOULUE,
    // et c'est le faux positif qu'A224 lot 5 avait trouvé dans son détecteur.
    const serveur = lire(REGLES);
    const bloc = serveur.slice(serveur.indexOf('export function nomDeLaClef'));
    const corpsServeur = bloc.slice(0, bloc.indexOf('\n}'));
    for (const operation of ['.trim()', "replace(/\\s+/g, ' ')", 'slice(0,']) {
      expect(corpsServeur).toContain(operation);
      expect(lire('apps/mobile/src/lib/clefs-dacces.ts')).toContain(operation);
    }
  });

  it('…et les deux rendent le MÊME résultat sur un balayage de cas', () => {
    // La confrontation de texte dit que les opérations sont là ; celle-ci dit
    // qu'elles produisent la même chose. *Une comparaison de code ne prouve pas
    // un comportement* — la leçon d'A224 lot 3, qui comparait des corps.
    const MAX = 60;
    const duServeur = (propose: string, defaut: string): string => {
      const nettoye = (propose ?? '').trim().replace(/\s+/g, ' ');
      if (!nettoye) return defaut;
      return nettoye.slice(0, MAX);
    };
    const cas = ['Mon iPhone', '  bords  ', 'a  b   c', 'x'.repeat(75), 'é'.repeat(70), 'Pixel 9'];
    for (const c of cas) expect(nomNormalise(c)).toBe(duServeur(c, 'PRECEDENT'));
    // Le seul écart est VOULU et nommé : sur un nom blanc, le serveur garde
    // l'ancien nom, le client rend le vide — et c'est le vide que `nomEnvoyable`
    // transforme en bouton inerte, pour que le cas n'arrive jamais.
    expect(nomNormalise('   ')).toBe('');
    expect(duServeur('   ', 'PRECEDENT')).toBe('PRECEDENT');
  });
});

describe('nomEnvoyable — ce que le serveur refuse VRAIMENT', () => {
  it('un nom blanc n’est pas envoyable : c’est le seul vrai refus', () => {
    expect(nomEnvoyable('')).toBe(false);
    expect(nomEnvoyable('   ')).toBe(false);
    expect(nomEnvoyable('\t\n')).toBe(false);
  });

  it('un seul caractère suffit, parce que le contrat dit `min(1)`', () => {
    expect(nomEnvoyable('a')).toBe(true);
    expect(nomEnvoyable(' a ')).toBe(true);
  });

  it('UN NOM TROP LONG RESTE ENVOYABLE — le serveur tronque, il ne refuse pas', () => {
    // **Le premier jet répondait `false` au-delà de 60**, sur la foi du
    // `.max(60)` du contrat Zod. Lu dans `webauthn.controller.ts` : ce
    // contrôleur est hérité, il ne valide PAS par le schéma — il n'y a aucun
    // refus à attendre, seulement 60 caractères gardés. *Un client qui refuse
    // ce que le serveur accepte invente une règle, et personne ne saura
    // laquelle des deux a raison.* Le plafond est tenu par le CHAMP.
    expect(nomEnvoyable('x'.repeat(200))).toBe(true);
    const ctrl = lire('apps/auth-service/src/controller/webauthn.controller.ts');
    const bloc = ctrl.slice(ctrl.indexOf('renameMyPasskey'), ctrl.indexOf('revokeMyPasskey'));
    expect(bloc).not.toContain('PasskeyRenameRequestSchema');
    expect(bloc).not.toContain('.parse(');
  });

  it('ne NORMALISE pas en répondant (CQS, D88)', () => {
    // Une fonction qui répond à une question n'écrit jamais.
    //
    // **LE PREMIER JET DE CETTE FICHE A ROUGI SUR LA FONCTION CORRECTE.** Il
    // interdisait `=` suivi d'autre chose que `=` ou `>` — et le corps porte
    // `length >= NOM_LONGUEUR_MINIMALE`, où le `=` du `>=` est suivi d'un
    // espace puis d'une lettre. *On vise un usage, jamais une orthographe* :
    // huitième fois ce mois-ci dans ce dépôt, et la première où le piège était
    // dans une fiche écrite pour l'énoncer.
    //
    // L'usage, ici, c'est « le corps est UNE SEULE expression rendue ».
    const source = lire('apps/mobile/src/lib/clefs-dacces.ts');
    const debut = source.indexOf('export function nomEnvoyable');
    const corps = source.slice(source.indexOf('{', debut) + 1, source.indexOf('\n}', debut));
    const instructions = corps.split(';').map((i) => i.trim()).filter((i) => i.length > 0);
    expect(instructions).toHaveLength(1);
    expect(instructions[0].startsWith('return ')).toBe(true);
  });
});

describe('leNomChange — ne pas appeler pour rien, ni mentir', () => {
  it('le même nom à des espaces près n’est PAS un changement', () => {
    expect(leNomChange('Mon iPhone', '  Mon iPhone ')).toBe(false);
    expect(leNomChange('Mon iPhone', 'Mon   iPhone')).toBe(false);
    expect(leNomChange('Mon iPhone', 'Mon iPhone')).toBe(false);
  });

  it('un vrai changement en est un', () => {
    expect(leNomChange('Mon iPhone', 'Mon iPad')).toBe(true);
    expect(leNomChange('Mon iPhone', 'mon iphone')).toBe(true); // la casse compte
  });

  it('au-delà de 60, deux noms qui ne diffèrent qu’APRÈS la coupe sont le même', () => {
    // Le serveur n'écrira que les 60 premiers caractères : annoncer un
    // changement que personne ne verra serait un message faux.
    const base = 'x'.repeat(60);
    expect(leNomChange(base + 'A', base + 'B')).toBe(false);
  });
});

describe('demandeLaFenetreSudo — l’asymétrie vient du SERVEUR', () => {
  it('retirer demande la fenêtre, renommer non', () => {
    expect(demandeLaFenetreSudo('retirer')).toBe(true);
    expect(demandeLaFenetreSudo('renommer')).toBe(false);
  });

  it('et c’est bien ce que fait le contrôleur, route par route', () => {
    // **La règle n'est pas devinée : elle est LUE.** Un client qui exigerait un
    // code là où le serveur n'en demande pas apprendrait à les expédier ; un
    // client qui n'en demanderait pas là où le serveur en demande donnerait un
    // échec incompréhensible.
    const ctrl = lire('apps/auth-service/src/controller/webauthn.controller.ts');
    const renommage = ctrl.slice(ctrl.indexOf('renameMyPasskey'), ctrl.indexOf('revokeMyPasskey'));
    const retrait = ctrl.slice(ctrl.indexOf('revokeMyPasskey'));
    expect(renommage).not.toContain('requireSudo');
    expect(retrait).toContain('requireSudo');
  });
});

describe('l’appel HTTP du renommage', () => {
  const api = () => lire('apps/mobile/src/lib/api/passkeys.api.ts');

  it('c’est bien un PATCH sur la route du contrat', () => {
    const s = sansCommentaires(api());
    expect(s).toContain("method: 'PATCH'");
    expect(s).toContain('/auth/me/passkeys/${id}');
    // Le corps porte `name`, le nom du champ du contrat — pas `nom`.
    expect(s).toMatch(/body:\s*\{\s*name:\s*nom\s*\}/);
  });

  it('la route existe côté serveur, avec ce verbe', () => {
    expect(lire('apps/auth-service/src/routes/auth.router.ts')).toMatch(
      /router\.patch\("\/auth\/me\/passkeys\/:id",\s*isAuthenticated,\s*renameMyPasskey\)/
    );
  });

  it('le champ du contrat Zod est bien `name`, borné à 60', () => {
    const contrat = lire('packages/libs/api-contracts/src/auth/member-auth.schema.ts');
    expect(contrat).toContain('PasskeyRenameRequestSchema');
    const ligne = /export const PasskeyRenameRequestSchema =.*/.exec(contrat);
    expect(ligne).not.toBeNull();
    expect((ligne as RegExpExecArray)[0]).toContain('name: z.string().min(1).max(60)');
  });

  it('AUCUNE RÈGLE PURE NE VIT DANS CE FICHIER, et la raison est écrite', () => {
    // **Le premier jet y avait mis `nomEnvoyable`.** Ce fichier importe
    // `client.ts` → `base-url.ts` → `expo-constants` : le harnais
    // (`testEnvironment: node`) ne sait pas le charger, donc la règle aurait
    // été INTESTABLE — payé par D102 et D105 le même jour. *Quand une fiche ne
    // peut pas charger ton code, elle te dit où est la frontière.*
    const s = sansCommentaires(api());
    expect(s).toContain("from '@/lib/api/client'");
    for (const regle of ['nomEnvoyable', 'nomNormalise', 'leNomChange', 'NOM_LONGUEUR_MAXIMALE']) {
      expect(s).not.toContain(regle);
    }
    expect(api()).toMatch(/intestable/i);
  });
});

describe('l’écran sait renommer, et le dit', () => {
  const ecran = () => lire('apps/mobile/src/app/securite/index.tsx');

  it('une rangée qui porte DEUX gestes demande lequel', () => {
    const s = sansCommentaires(ecran());
    expect(s).toContain('gestesSurLaClef');
    expect(s).toContain("t('clefs.renommer')");
    // Le menu nomme la clé concernée : « renommer cette clé » sans dire laquelle
    // ne vaut rien sur une liste.
    expect(s).toContain("t('clefs.gestesCorps', { nom: clef.name })");
  });

  it('…et le menu ne REMPLACE PAS la confirmation du retrait', () => {
    // Un menu est une liste de choix, pas une confirmation. Le retrait garde ses
    // deux temps : le pouce qui vise « Renommer » et touche « Retirer » ne doit
    // pas supprimer un moyen de se connecter.
    const s = sansCommentaires(ecran());
    expect(s).toContain('demanderLeRetrait(clef)');
    expect(s).toContain("t('clefs.confirmerTitre')");
    // Deux dialogues système distincts, et le second est bien le destructif.
    expect(s.split('Alert.alert(').length - 1).toBe(2);
  });

  it('le champ part REMPLI du nom actuel', () => {
    // Renommer, c'est corriger un texte, pas en retrouver un.
    expect(sansCommentaires(ecran())).toContain('setNom(clef.name)');
  });

  it('LE PLAFOND DU CHAMP VIENT DE LA RÈGLE, pas d’un 60 recopié', () => {
    const s = sansCommentaires(ecran());
    expect(s).toContain('maxLongueur={NOM_LONGUEUR_MAXIMALE}');
    expect(s).not.toMatch(/maxLongueur=\{60\}/);
  });

  it('un nom blanc rend le bouton inerte, et l’état est ANNONCÉ', () => {
    const s = sansCommentaires(ecran());
    expect(s).toContain('disabled={!nomEnvoyable(nom) || occupe}');
    // *Un bouton grisé sans état annoncé n'est pas désactivé, il est décoratif.*
    expect(s).toContain('accessibilityState={{ disabled: !nomEnvoyable(nom) || occupe }}');
  });

  it('un nom inchangé n’appelle PAS le réseau', () => {
    const s = sansCommentaires(ecran());
    const debut = s.indexOf('const enregistrerLeNom');
    const corps = s.slice(debut, s.indexOf('}, [aRenommer, charger, nom, t]);', debut));
    // Le garde passe AVANT l'appel — l'ordre est la moitié de la règle.
    expect(corps.indexOf('leNomChange')).toBeLessThan(corps.indexOf('renommerUneClef('));
    expect(corps).toContain("setMessage(t('clefs.nomInchange'))");
  });

  it('le renommage ne demande AUCUN code, et referme la porte sudo', () => {
    const s = sansCommentaires(ecran());
    const debut = s.indexOf('const enregistrerLeNom');
    const corps = s.slice(debut, s.indexOf('}, [aRenommer, charger, nom, t]);', debut));
    expect(corps).not.toContain('demanderLeCodeSudo');
    expect(corps).not.toContain('verifierLeCodeSudo');
    // Et deux formulaires ne s'ouvrent jamais ensemble sur la même page.
    const ouvrir = s.slice(s.indexOf('const ouvrirLeRenommage'), s.indexOf('const enregistrerLeNom'));
    expect(ouvrir).toContain('setARetirer(null)');
  });

  it('le champ de saisie est le composant PARTAGÉ, pas une copie locale', () => {
    // D110 : *une source de vérité que l'on n'importe pas est un commentaire.*
    const s = ecran();
    expect(s).toContain("import { ChampDeSaisie } from '@/components/reglages/champ-de-saisie'");
    expect(s).not.toMatch(/function Champ(Texte|DeSaisie)\(/);
  });

  it('aucun `autoComplete` n’est posé sur le nom d’un objet', () => {
    // Il n'existe aucune valeur pour « nom que tu donnes à un appareil », et une
    // valeur au hasard ferait proposer au clavier un nom de personne.
    const s = sansCommentaires(ecran());
    const bloc = s.slice(s.indexOf('<ChampDeSaisie'), s.indexOf('</View>', s.indexOf('<ChampDeSaisie')));
    expect(bloc).not.toContain('autoComplete');
  });

  it.each(['fr', 'en'] as const)('%s : les dix textes du renommage existent', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).clefs;
    for (const cle of [
      'gestesTitre', 'gestesCorps', 'renommer', 'renommerTitre', 'renommerAide',
      'renommerChamp', 'renommerExemple', 'renommerEnregistrer', 'renommee', 'nomInchange',
    ]) {
      expect(typeof d[cle]).toBe('string');
      expect(String(d[cle]).trim().length).toBeGreaterThan(0);
    }
  });

  it.each(['fr', 'en'] as const)('%s : l’aide de la liste nomme les DEUX gestes', (locale) => {
    // **Elle ne nommait que le retrait, et c'était vrai la veille.** *Une phrase
    // d'aide qui décrit un geste quand il y en a deux est périmée en silence.*
    const aide = String(JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).clefs.listeAide);
    const [renommer, retirer] = locale === 'fr' ? ['renommer', 'retirer'] : ['rename', 'remove'];
    expect(aide.toLowerCase()).toContain(renommer);
    expect(aide.toLowerCase()).toContain(retirer);
  });
});
