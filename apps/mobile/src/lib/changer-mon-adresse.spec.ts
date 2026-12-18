/**
 * changer-mon-adresse.spec.ts — changer l'adresse de connexion (R24.7, D281)
 * ============================================================================
 * Frontière A223 : aucun rendu, aucun module natif. Six choses tenues ici :
 *
 *   ① ce que le client garde, et **ce qu'il ne valide PAS** — la forme d'une
 *      adresse appartient au serveur, et `booking-rules.ts` en porte déjà un
 *      contrôle qu'on ne recopie pas ;
 *   ② les **deux régimes** : sudo sur `request`, rien sur `confirm` — LU dans le
 *      contrôleur, jamais supposé ;
 *   ③ les trois refus du parcours, et **les refus de CODE qui ne sont pas
 *      réécrits** ;
 *   ④ **les deux codes, dans deux boîtes différentes** : le piège de ce
 *      parcours, et les mots qui le désamorcent ;
 *   ⑤ `revokedSessions`, que le SITE a perdu au typage ;
 *   ⑥ le câblage, et le clavier du champ.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  ADRESSE_LONGUEUR_MAXIMALE,
  CLES_DE_MESSAGE,
  CLE_GENERIQUE,
  REFUS_DU_CHANGEMENT,
  cEstDejaMonAdresse,
  cleDuRefus,
  demandeEnvoyable,
  demandeLaFenetreSudo,
  estUnRefusDuChangement,
  peutEtreUneAdresse,
  suiteDuRefus,
} from './changer-mon-adresse';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
/** *On vise un usage, jamais une orthographe* — payé dix fois ce mois-ci. */

const MODULE = 'apps/mobile/src/lib/changer-mon-adresse.ts';
const ECRAN = 'apps/mobile/src/app/securite/adresse-email.tsx';
const CONTROLEUR = 'apps/auth-service/src/controller/account.controller.ts';
const CONTRAT = 'packages/libs/api-contracts/src/admin/member-sessions.schema.ts';

/* ══ ① CE QUE LE CLIENT GARDE — ET CE QU'IL NE VALIDE PAS ════════════════ */

describe('peutEtreUneAdresse — « ça PEUT en être une », pas « c’en est une »', () => {
  it('refuse ce qui ne peut PAS être une adresse', () => {
    for (const mauvais of ['', '   ', 'sansarobase', '@exemple.com', 'marven@', 'a b@c.d', 'a@b c', 'a@@b']) {
      expect(peutEtreUneAdresse(mauvais)).toBe(false);
    }
  });

  it('accepte ce que le serveur pourrait accepter', () => {
    for (const bon of ['marven@exemple.com', '  marven@exemple.com  ', 'a+b@sous.exemple.co.uk', 'x@y']) {
      expect(peutEtreUneAdresse(bon)).toBe(true);
    }
  });

  it('EST PLUS PERMISSIF que le contrôle du tunnel, et la raison est écrite', () => {
    // `booking-rules.ts` exige en plus un point dans le domaine, parce qu'on y
    // saisit l'adresse d'un TIERS qu'on peut avoir mal recopiée. Ici on saisit
    // la sienne. *Refuser plus que le serveur n'accepte invente une règle, et
    // personne ne saura laquelle des deux a raison* (D278, sur une borne de 60).
    expect(peutEtreUneAdresse('x@y')).toBe(true);
    const tunnel = lire('apps/mobile/src/lib/booking-rules.ts');
    expect(tunnel).toContain('[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}');
    expect(lire(MODULE)).toMatch(/plus permissif/i);
  });

  it('CE MODULE N’ÉCRIT AUCUNE EXPRESSION RÉGULIÈRE DE FORME', () => {
    // Le dépôt le dit : *« on factorise au moment où l'on devient le quatrième,
    // pas le deuxième »* (`lib/photos.ts`), et entrer dans le tunnel de
    // réservation pour un motif cosmétique est « un risque, pas une dette qu'on
    // paie ». Donc ni extraction, ni deuxième expression de forme : on découpe
    // sur `@` et on refuse les espaces, rien de plus.
    const s = sansCommentaires(lire(MODULE));
    expect(s).not.toContain('[^\\s@]+@');
    expect(s).not.toMatch(/\\.\[\^/);
    expect(s).toContain("split('@')");
    // Et la règle du dépôt est bien là où je la cite.
    expect(lire('apps/mobile/src/lib/photos.ts')).toMatch(/quatrième, pas le deuxième/);
  });

  it('la borne de 254 vient du CONTRAT', () => {
    const contrat = lire(CONTRAT);
    expect(contrat).toContain('newEmail: z.string().trim().email().max(254)');
    expect(ADRESSE_LONGUEUR_MAXIMALE).toBe(254);
    expect(peutEtreUneAdresse(`${'a'.repeat(250)}@b.co`)).toBe(false);
  });
});

describe('cEstDejaMonAdresse — un refus certain qu’on évite de demander', () => {
  it('compare sur l’adresse NORMALISÉE, comme le serveur', () => {
    // `normalizeEmail` côté serveur vaut `trim().toLowerCase()`.
    expect(cEstDejaMonAdresse('marven@exemple.com', 'marven@exemple.com')).toBe(true);
    expect(cEstDejaMonAdresse('  Marven@Exemple.COM ', 'marven@exemple.com')).toBe(true);
    expect(cEstDejaMonAdresse('autre@exemple.com', 'marven@exemple.com')).toBe(false);
    expect(lire('apps/auth-service/src/utils/auth.helper.ts')).toContain(
      'export const normalizeEmail = (email: string) => email.trim().toLowerCase();'
    );
  });

  it('une adresse courante absente n’est jamais « la même »', () => {
    // *Un état vide affirmé n'est pas une réponse* (D156) : sans adresse
    // courante, on ne sait pas, donc on laisse le serveur trancher.
    expect(cEstDejaMonAdresse('marven@exemple.com', null)).toBe(false);
    expect(cEstDejaMonAdresse('marven@exemple.com', undefined)).toBe(false);
    expect(cEstDejaMonAdresse('marven@exemple.com', '  ')).toBe(false);
  });

  it('DEUX VIDES NE SONT PAS « LA MÊME ADRESSE » — le cas que mes essais manquaient', () => {
    // **Un contre-essai a retiré le garde `actuelle.length > 0` et RIEN n'a
    // rougi** : mes cas comparaient tous une saisie PLEINE à une courante vide,
    // où l'égalité est fausse de toute façon. Le garde ne sert que quand les
    // DEUX sont vides — et sans lui, un champ vide afficherait « C'est déjà ton
    // adresse » à quelqu'un dont on ne connaît pas l'adresse.
    //
    // *Un contre-essai qui ne rougit pas ne dit pas que le code est juste : il
    // dit que la fiche ne regardait pas là.*
    expect(cEstDejaMonAdresse('', null)).toBe(false);
    expect(cEstDejaMonAdresse('   ', undefined)).toBe(false);
    expect(cEstDejaMonAdresse('', '')).toBe(false);
  });

  it('le serveur refuse bien ce cas, et avec ce code', () => {
    const bloc = lire(CONTROLEUR);
    expect(bloc).toContain('code: "EMAIL_SAME"');
  });
});

describe('demandeEnvoyable — les deux conditions, et rien de plus', () => {
  it('il faut que ça puisse être une adresse ET que ce soit une autre', () => {
    expect(demandeEnvoyable('autre@exemple.com', 'marven@exemple.com')).toBe(true);
    expect(demandeEnvoyable('marven@exemple.com', 'marven@exemple.com')).toBe(false);
    expect(demandeEnvoyable('pasuneadresse', 'marven@exemple.com')).toBe(false);
    expect(demandeEnvoyable('', 'marven@exemple.com')).toBe(false);
  });
});

/* ══ ② LES DEUX RÉGIMES, LUS DANS LE CONTRÔLEUR ══════════════════════════ */

describe('la fenêtre sudo n’est demandée que sur la PREMIÈRE route', () => {
  it('la règle du client le dit', () => {
    expect(demandeLaFenetreSudo('saisie')).toBe(true);
    expect(demandeLaFenetreSudo('code')).toBe(false);
    expect(demandeLaFenetreSudo('change')).toBe(false);
  });

  it('…et c’est ce que fait le contrôleur, route par route', () => {
    // **La règle n'est pas devinée : elle est LUE.** Troisième asymétrie de ce
    // genre en trois lots (D278, D279, celle-ci) : le client reflète le régime
    // du serveur, route par route.
    const ctrl = lire(CONTROLEUR);
    const demande = ctrl.slice(ctrl.indexOf('export const requestEmailChange'), ctrl.indexOf('export const confirmEmailChange'));
    const confirmation = ctrl.slice(ctrl.indexOf('export const confirmEmailChange'));
    expect(demande).toContain('requireSudo(req');
    expect(confirmation.slice(0, confirmation.indexOf('\n};'))).not.toContain('requireSudo');
  });

  it('le code reçu à la nouvelle adresse EST la preuve — et il est vérifié', () => {
    const ctrl = lire(CONTROLEUR);
    const confirmation = ctrl.slice(ctrl.indexOf('export const confirmEmailChange'));
    expect(confirmation).toContain('verifyEmailChangeOtp(');
  });
});

/* ══ ③ LES REFUS, ET CEUX QU'ON NE RÉÉCRIT PAS ═══════════════════════════ */

describe('suiteDuRefus — quatre suites, et l’ordre compte', () => {
  it('`SUDO_REQUIRED` ouvre la porte, il ne s’affiche pas (D83)', () => {
    expect(suiteDuRefus('SUDO_REQUIRED')).toBe('ouvrirLaFenetre');
  });

  it('une demande expirée RENVOIE À LA SAISIE, elle ne se contente pas d’un message', () => {
    // Le code en main ne vaut plus rien : *laisser retaper un code devant une
    // demande expirée est une impasse, un cran plus loin.*
    expect(suiteDuRefus('EMAIL_CHANGE_EXPIRED')).toBe('recommencer');
    // Et l'ordre est épinglé dans le fichier : après `SUDO_REQUIRED`, avant les
    // autres refus du parcours — sinon elle s'afficherait comme un message.
    const corps = /export function suiteDuRefus[\s\S]*?\n}/.exec(lire(MODULE)) as RegExpExecArray;
    expect(corps[0].indexOf('ouvreLaFenetre')).toBeLessThan(corps[0].indexOf('EMAIL_CHANGE_EXPIRED'));
    expect(corps[0].indexOf('EMAIL_CHANGE_EXPIRED')).toBeLessThan(corps[0].indexOf('estUnRefusDuChangement'));
  });

  it('les deux autres refus du parcours ont leur phrase ici', () => {
    expect(suiteDuRefus('EMAIL_SAME')).toBe('direLeRefus');
    expect(suiteDuRefus('EMAIL_ALREADY_USED')).toBe('direLeRefus');
    expect(cleDuRefus('EMAIL_SAME')).toBe('erreurs.EMAIL_SAME');
  });

  it('un refus de CODE est renvoyé à l’espace `auth`, jamais réécrit', () => {
    // `cleDuRefusDeCode` sert six parcours depuis D97 : une septième version
    // aurait été la faute que D276 avait évitée.
    expect(suiteDuRefus('OTP_EXPIRED')).toBe('direLeRefusDeCode');
    expect(suiteDuRefus('OTP_COOLDOWN')).toBe('direLeRefusDeCode');
    expect(suiteDuRefus('INCONNU')).toBe('direLeRefusDeCode');
    expect(cleDuRefus('OTP_EXPIRED')).toBe(CLE_GENERIQUE);
  });

  it('CE MODULE NE REDÉCLARE PAS LA RÈGLE SUDO — il l’importe', () => {
    // *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
    // Et c'est la correction de D279, où j'avais écrit un troisième `suiteDuRefus`.
    const s = sansCommentaires(lire(MODULE));
    expect(s).toContain("from '@/lib/fenetre-sudo'");
    expect(s).toContain('ouvreLaFenetre(');
    expect(s).not.toContain("'SUDO_REQUIRED'");
    expect(s).not.toContain('OTP_EXPIRED');
    expect(s).not.toMatch(/REFUS_DE_SAISIE\s*=/);
  });

  it('les trois refus du parcours sont ceux du serveur, et la liste est close', () => {
    const ctrl = lire(CONTROLEUR);
    for (const code of REFUS_DU_CHANGEMENT) expect(ctrl).toContain(`code: "${code}"`);
    expect(REFUS_DU_CHANGEMENT).toHaveLength(3);
    expect(CLES_DE_MESSAGE).toHaveLength(4);
    expect(estUnRefusDuChangement('EMAIL_SAME')).toBe(true);
    expect(estUnRefusDuChangement('email_same')).toBe(false);
    expect(estUnRefusDuChangement(null)).toBe(false);
  });
});

/* ══ ④ DEUX CODES, DEUX BOÎTES ═══════════════════════════════════════════ */

describe('LE PIÈGE DU PARCOURS : deux codes à six chiffres, deux boîtes', () => {
  it('le serveur envoie bien les deux, à deux adresses différentes', () => {
    const ctrl = lire(CONTROLEUR);
    // Le code de la fenêtre sudo part à l'adresse ACTUELLE…
    expect(lire('apps/auth-service/src/controller/privacy.controller.ts')).toContain(
      'sendSudoOtp(req.user.firstName, emailKey'
    );
    // …celui du changement, à la NOUVELLE.
    expect(ctrl).toContain('sendEmailChangeOtp(req.user.firstName, newEmailKey');
  });

  it.each(['fr', 'en'] as const)('%s : chaque écran de code DIT dans quelle boîte regarder', (locale) => {
    // *Un code qu'on cherche dans la mauvaise boîte se lit comme un code qui
    // n'est pas arrivé* — le faux bug du 11/12, où un code attendu dans Gmail
    // dormait dans Mailpit.
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).adresseEmail;
    const [actuelle, nouvelle] = locale === 'fr' ? ['ACTUELLE', 'nouvelle'] : ['CURRENT', 'new'];
    expect(String(d.sudoCorps)).toContain(actuelle);
    expect(String(d.sudoCorps)).toContain('{email}');
    expect(String(d.codeCorps)).toContain('{email}');
    expect(String(d.codeTitre).toLowerCase()).toContain(nouvelle.toLowerCase());
  });

  it('l’écran passe DEUX adresses différentes aux deux phrases', () => {
    const s = sansCommentaires(lire(ECRAN));
    // La porte sudo nomme l'adresse COURANTE…
    expect(s).toContain("t('adresseEmail.sudoCorps', { email: user?.email ?? '' })");
    // …et la confirmation nomme celle qu'on vient de SAISIR.
    expect(s).toContain("t('adresseEmail.codeCorps', { email: adresse.trim() })");
  });

  it('les deux codes sont DEUX états distincts, jamais le même champ', () => {
    // Un champ partagé garderait les six chiffres de la porte sudo au moment de
    // confirmer, et enverrait le mauvais code à la bonne route.
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain('const [codeSudo, setCodeSudo] = useState');
    expect(s).toContain('const [codeDeConfirmation, setCodeDeConfirmation] = useState');
    expect(s).toContain('verifierLeCodeSudo(codeSudo)');
    expect(s).toContain('confirmerLeChangementDAdresse(codeDeConfirmation)');
  });

  it('la longueur des deux codes vient de la règle partagée', () => {
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain("from '@/lib/fenetre-sudo'");
    expect(s.match(/codeEnvoyable\(/g)?.length).toBeGreaterThanOrEqual(4);
    expect(s).not.toMatch(/\.length\s*[<>]=?\s*6/);
  });
});

/* ══ ⑤ CE QUE LE SITE AVAIT PERDU ════════════════════════════════════════ */

describe('revokedSessions — servi, et le site l’a perdu au typage', () => {
  it('le serveur le rend', () => {
    const ctrl = lire(CONTROLEUR);
    const confirmation = ctrl.slice(ctrl.indexOf('export const confirmEmailChange'));
    expect(confirmation).toContain('revokeOtherSessions(req.user.id, jti)');
    expect(confirmation).toContain('revokedSessions: revoked');
  });

  it('le mobile le DÉCLARE et l’affiche', () => {
    // *Un champ servi que le client ne déclare pas est jeté au `JSON.parse`*
    // (D102), et ici il emportait une conséquence de SÉCURITÉ.
    // **On vise LE type de cette route, pas la chaîne « revokedSessions »** :
    // `MotDePasseChange` la porte aussi, et un contre-essai qui retirait la
    // déclaration ici restait vert parce que la fiche trouvait l'autre. *Une
    // assertion qui cherche une chaîne dans tout un fichier trouve le voisin.*
    const api = sansCommentaires(lire('apps/mobile/src/lib/api/privacy.api.ts'));
    const bloc = api.slice(api.indexOf('export type ChangementDAdresseConfirme'));
    expect(bloc.indexOf('export type ChangementDAdresseConfirme')).toBe(0);
    expect(bloc.slice(0, bloc.indexOf('};'))).toContain('revokedSessions: number');
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain('resultat.revokedSessions');
    expect(s).toContain("t('adresseEmail.faitDeconnectes'");
    expect(s).toContain("t('adresseEmail.faitAucunAutre')");
  });

  it('LE SITE LE DÉCLARE AUSSI, DEPUIS R30.2 — et il l’affiche comme pour le MOT DE PASSE', () => {
    // **CETTE FICHE A ROUGI LE JOUR DE LA CORRECTION, ET C'ÉTAIT SON TRAVAIL.**
    // Elle épinglait la dette de D281 1D — le site ne déclarait pas
    // `revokedSessions`, donc rien ne pouvait l'afficher — et disait en toutes
    // lettres « le jour où le site le déclarera, cette fiche rougira et la dette
    // disparaîtra ». R30.2 (D287) l'a déclaré : la fiche a rougi dans la CI de
    // #639, et elle décrit maintenant l'état CORRIGÉ.
    //
    // *Une fiche qui épingle un défaut comme attendu est un réveil, pas une
    // garantie : elle doit être réécrite par le lot qui paie la dette, jamais
    // désactivée.* D126 préfère pour cela `it.failing` portant l'attendu
    // CORRECT, parce qu'il dit au lecteur ce qu'il faut écrire ; un `toContain`
    // sur le défaut ne dit que ce qu'il faut effacer.
    const api = lire('apps/user-ui/src/services/account.api.ts');
    const ligneEmail = /export const confirmEmailChange = .*/.exec(api) as RegExpExecArray;
    expect(ligneEmail[0]).toContain('revokedSessions');
    const lignePwd = /export const changePassword = .*/.exec(api) as RegExpExecArray;
    expect(lignePwd[0]).toContain('revokedSessions');
    // Et les DEUX gestes l'affichent, au même seuil : *deux conséquences
    // identiques se disent de la même façon, ou l'une des deux passe pour
    // moindre.*
    const ecran = lire('apps/user-ui/src/components/dashboard/sections/Security.tsx');
    expect([...ecran.matchAll(/r\.revokedSessions > 0/g)]).toHaveLength(2);
  });

  it.each(['fr', 'en'] as const)('%s : le pluriel du compte ne colle pas le nombre à du texte', (locale) => {
    // Le défaut de D280 : dans un `plural`, `#` EST le nombre, et `#min`
    // rendrait « 50min ». *Un contrôle qui vérifie la forme ne dit rien du
    // résultat* — on vise donc la classe de défaut.
    const phrase = String(JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).adresseEmail.faitDeconnectes);
    expect(phrase).toContain('plural');
    expect(phrase).not.toMatch(/#[A-Za-z]/);
  });
});

/* ══ ⑥ LE CÂBLAGE, ET LE CLAVIER ═════════════════════════════════════════ */

describe('le câblage de l’écran', () => {
  it('la route est sous `securite/`, donc couverte par la pile déjà déclarée', () => {
    // `<Stack.Screen name="securite" />` vaut pour le DOSSIER depuis D276 : un
    // fichier de plus n'a rien à déclarer. *Une fiche qui exigerait ici une
    // déclaration explicite serait fausse* — on épingle la raison.
    expect(lire('apps/mobile/src/app/_layout.tsx')).toContain('<Stack.Screen name="securite" />');
    expect(lire('apps/mobile/src/app/_layout.tsx')).not.toContain('securite/adresse-email');
  });

  it('Sécurité y mène, et une seule fois', () => {
    expect(lire('apps/mobile/src/app/securite/index.tsx').split("router.push('/securite/adresse-email')")).toHaveLength(2);
  });

  it('LA PORTE EST DANS SÉCURITÉ, avec le mot de passe et les appareils', () => {
    // Trois raisons convergentes : c'est un identifiant de connexion, le serveur
    // la range avec le mot de passe et les sessions, et la changer déconnecte
    // les autres appareils.
    const s = sansCommentaires(lire('apps/mobile/src/app/securite/index.tsx'));
    const bloc = s.slice(s.indexOf("router.push('/securite/mot-de-passe')"), s.indexOf('</BlocDeReglages>'));
    expect(bloc).toContain("router.push('/securite/adresse-email')");
    // Et elle n'est PAS dans « Mes données » : ce n'est pas une préférence.
    expect(sansCommentaires(lire('apps/mobile/src/app/parametres.tsx'))).not.toContain('adresse-email');
  });

  it('LES TROIS CONSÉQUENCES SONT DITES AVANT LE PREMIER GESTE', () => {
    const s = sansCommentaires(lire(ECRAN));
    // **D'ABORD LA PRÉSENCE, ENSUITE L'ORDRE.** Un contre-essai a SUPPRIMÉ le
    // bloc des conséquences et la fiche est restée verte : `indexOf` rend `-1`,
    // et `-1 < n` est vrai. *Une comparaison de positions est vide quand la
    // chose est absente* — la famille du `slice(indexOf(x), indexOf(y))` qui
    // rend une chaîne vide et satisfait tous les `not.toContain` (D98).
    const ouEstLaPhrase = s.indexOf("t('adresseEmail.consequences')");
    const ouEstLeBouton = s.indexOf("t('adresseEmail.envoyerLeCode')");
    expect(ouEstLaPhrase).toBeGreaterThan(-1);
    expect(ouEstLeBouton).toBeGreaterThan(-1);
    // La phrase est rendue avant les blocs de saisie, pas après l'envoi.
    expect(ouEstLaPhrase).toBeLessThan(ouEstLeBouton);
    for (const locale of ['fr', 'en'] as const) {
      const phrase = String(JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).adresseEmail.consequences);
      const [deco, avis] = locale === 'fr' ? ['déconnecte', 'avis'] : ['signs out', 'notice'];
      expect(phrase.toLowerCase()).toContain(deco.toLowerCase());
      expect(phrase.toLowerCase()).toContain(avis.toLowerCase());
    }
  });

  it('la session est RAFRAÎCHIE après le changement', () => {
    // Sans cela, la carte de compte de Paramètres continuerait d'afficher
    // l'ancienne adresse — *un écran qui montre ce qui n'est plus vrai est pire
    // qu'un écran vide.*
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain('await rafraichir()');
    const ouEstLEtat = s.indexOf("setEtape('change')");
    const ouEstLeRafraichissement = s.indexOf('await rafraichir()');
    expect(ouEstLEtat).toBeGreaterThan(-1);
    expect(ouEstLeRafraichissement).toBeGreaterThan(-1);
    expect(ouEstLEtat).toBeLessThan(ouEstLeRafraichissement);
  });

  it('l’adresse FINALE affichée est celle du SERVEUR, pas la saisie', () => {
    // Le serveur NORMALISE (minuscules) : afficher la saisie dirait
    // « Marven@Exemple.com » là où le compte porte « marven@exemple.com ».
    expect(sansCommentaires(lire(ECRAN))).toContain('email: resultat.email');
  });

  it('un visiteur voit la PORTE, jamais le contenu — et il a une sortie (D104)', () => {
    const s = lire(ECRAN);
    expect(s).toContain('<IdentityGate destination="parametres" onDismiss={() => revenir()}>');
  });

  it('LE CHAMP PORTE LE CLAVIER D’UNE ADRESSE, et pas de capitale', () => {
    // *Un clavier qui cache la touche dont on a besoin est une faute de saisie
    // en attente* : sur le clavier par défaut, `@` et `.` sont dans un sous-menu.
    expect(sansCommentaires(lire(ECRAN))).toContain("clavier=\"email\"");
    const champ = lire('apps/mobile/src/components/reglages/champ-de-saisie.tsx');
    expect(champ).toContain("clavier === 'email' ? 'email-address' : clavier");
    // Et une adresse ne se capitalise pas — défaut en attente avant ce lot.
    const bloc = /autoCapitalize=\{[\s\S]*?\}/.exec(champ) as RegExpExecArray;
    expect(bloc[0]).toContain("clavier === 'email'");
    expect(bloc[0]).toContain("'none'");
  });

  it('l’extension du champ partagé ne change RIEN pour ses appelants existants', () => {
    // Deux claviers existaient (`default`, `phone-pad`) et leurs
    // `autoCapitalize` sont inchangés : *une extension qui déplace le
    // comportement de ses appelants n'est pas une extension, c'est une
    // réécriture.*
    const champ = lire('apps/mobile/src/components/reglages/champ-de-saisie.tsx');
    const bloc = /autoCapitalize=\{[\s\S]*?\n        \}/.exec(champ) as RegExpExecArray;
    expect(bloc[0]).toContain("clavier === 'phone-pad'");
    expect(bloc[0]).toContain("'sentences'");
    expect(bloc[0]).toContain("'words'");
  });

  it.each(['fr', 'en'] as const)('%s : les textes de l’écran sont là', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).adresseEmail;
    for (const cle of [
      'rangee', 'titre', 'retour', 'intro', 'consequences', 'champ', 'champExemple',
      'dejaLaTienne', 'envoyerLeCode', 'envoiEnCours', 'sudoTitre', 'sudoCorps', 'continuer',
      'codeTitre', 'codeCorps', 'confirmer', 'faitTitre', 'faitCorps', 'faitAucunAutre', 'terminer',
    ]) {
      expect(typeof d[cle]).toBe('string');
      expect(String(d[cle]).trim().length).toBeGreaterThan(0);
    }
    for (const cle of CLES_DE_MESSAGE) {
      const valeur = cle.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], d);
      expect(typeof valeur).toBe('string');
    }
    // L'intro NOMME l'adresse actuelle : « ton adresse » sans la dire ne permet
    // pas de vérifier qu'on est sur le bon compte.
    expect(String(d.intro)).toContain('{email}');
    expect(String(d.faitCorps)).toContain('{email}');
  });

  it.each(['fr', 'en'] as const)('%s : aucune phrase ne fait lire un identifiant technique', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/tabs.json`)).adresseEmail;
    for (const phrase of Object.values(d.erreurs as Record<string, string>)) {
      expect(String(phrase)).not.toMatch(/EMAIL_[A-Z_]+|OTP_[A-Z_]+|SUDO_REQUIRED/);
    }
  });
});

/* ══ Le commentaire serveur qui ment, nommé et non corrigé ═══════════════ */

describe('les deux durées servies, et le commentaire périmé', () => {
  it('le contrôleur ne porte plus de durée fausse, et NOMME sa constante', () => {
    // **SECOND RÉVEIL DU MÊME LOT, ET IL A SONNÉ.** Cette fiche épinglait le
    // commentaire de D281 1E — « la fenêtre de CHANGEMENT (30 min) » contre « le
    // CODE (10 min) », alors que la constante vaut 10 pour les deux — et disait
    // « cette fiche rougira le jour de la correction, et c'est voulu ». R30.3
    // (D287) a corrigé le commentaire ; elle décrit l'état corrigé.
    //
    // *Un commentaire absent fait chercher ; un commentaire faux fait conclure* —
    // celui-ci n'était pas un chiffre périmé mais un RAISONNEMENT périmé, qui
    // argumentait une distinction inexistante en citant une décision à l'appui.
    // D'où la règle : **un commentaire nomme la constante, il ne recopie pas sa
    // valeur** (D225, transposé du chiffre de gouvernance au chiffre de code).
    const controleur = lire(CONTROLEUR);
    const debut = controleur.indexOf('`expiresInMinutes` décrit la fenêtre');
    expect(debut).toBeGreaterThanOrEqual(0); // la tranche prouve ses bornes (D98)
    const fin = controleur.indexOf('`expiresAt`', debut);
    expect(fin).toBeGreaterThan(debut);
    const phrase = controleur.slice(debut, fin);
    expect(phrase).not.toMatch(/\d+\s*min/);
    expect(phrase).toContain('EMAIL_CHANGE_TTL_MINUTES');
    expect(lire(CONTRAT)).toContain('export const EMAIL_CHANGE_TTL_MINUTES = 10;');
  });

  it('L’ÉCRAN N’ÉCRIT AUCUNE DURÉE — il n’en affiche pas une fausse', () => {
    const s = sansCommentaires(lire(ECRAN)) + sansCommentaires(lire(MODULE));
    expect(s).not.toMatch(/\b(10|30)\s*min/i);
    expect(s).not.toMatch(/MINUTES\s*=|TTL/);
  });

  it('les deux champs servis sont DÉCLARÉS, parce qu’ils sont servis (D102)', () => {
    const api = sansCommentaires(lire('apps/mobile/src/lib/api/privacy.api.ts'));
    expect(api).toContain('expiresInMinutes: number');
    expect(api).toContain('expiresAt: string');
    expect(api).toContain('pendingEmail: string');
  });
});
