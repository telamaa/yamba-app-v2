/**
 * auth-login-parite.spec.ts — la connexion, et ce qui doit rester vrai des
 * DEUX côtés (D96).
 * ==========================================================================
 * Page 3 de la passe de finitions, et le premier lot où c'est le SITE qui
 * s'aligne sur le téléphone : jusqu'ici les deux applications ne proposaient
 * pas le même parcours (identifier-first sur le mobile, formulaire unique sur
 * le site), ni le même ordre (les fournisseurs sociaux au-dessus du
 * formulaire sur le site, alors que sa propre page d'inscription les met
 * dessous), ni la même façon de lire un refus.
 *
 * Ce dernier point est le plus coûteux, et il ne se voyait nulle part : le
 * site comparait le MESSAGE anglais de l'API à dix-huit chaînes normalisées
 * (« request failed with status code 401 », « too many attempts »…). Un mot
 * reformulé côté serveur — ce qu'aucune fiche du dépôt n'interdit, puisque
 * ces messages sont des messages et non des codes — et l'Expéditeur recevait
 * « Connexion impossible pour le moment » à la place de la vraie raison. Le
 * mobile lisait déjà `details.code` (RG-MOB-1). Une règle, deux
 * implémentations, dont une fausse : c'est exactement le motif que D92 a
 * trouvé sur `maskEmail`.
 *
 * Comme ses deux sœurs (`auth-register-parite`, `auth-verify-parite`), cette
 * fiche lit les deux fronts comme du TEXTE : c'est le seul endroit du dépôt
 * où un test voit les deux à la fois, et la règle porte sur leur accord.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

const FORM_WEB = join(WEB, 'src/components/auth/forms/LoginForm.tsx');
const CODES_WEB = join(WEB, 'src/lib/auth/auth-error-codes.ts');
const ECRAN_IDENTIFIANT = join(MOBILE, 'src/app/(auth)/login.tsx');
const ECRAN_MOT_DE_PASSE = join(MOBILE, 'src/app/(auth)/login-password.tsx');

const lire = (chemin: string): string => readFileSync(chemin, 'utf8');

function login(front: string, locale: string): Record<string, string> {
  const dictionnaire = JSON.parse(
    readFileSync(join(front, `messages/${locale}/auth.json`), 'utf8')
  ) as { login: Record<string, string> };
  return dictionnaire.login;
}

function erreurs(front: string, locale: string): Record<string, string> {
  return login(front, locale).errors as unknown as Record<string, string>;
}

const LOCALES = ['fr', 'en'];

/** Les textes qui disent LA MÊME CHOSE sur les deux fronts, donc mot pour mot. */
const TEXTES_PARTAGES = [
  'title',
  'subtitle',
  'emailLabel',
  'emailPlaceholder',
  'methodPassword',
  'passwordTitle',
  'changeEmail',
  'passwordLabel',
  'passwordPlaceholder',
  'forgot',
  'rememberLabel',
  'rememberHelper',
  'submit',
  'noAccount',
  'registerLink',
];

describe('les deux connexions existent là où ces fiches les cherchent', () => {
  it.each([
    ['le formulaire du site', FORM_WEB],
    ['les codes de refus du site', CODES_WEB],
    ['l’étape identifiant du mobile', ECRAN_IDENTIFIANT],
    ['l’étape mot de passe du mobile', ECRAN_MOT_DE_PASSE],
  ])('%s', (_quoi, chemin) => {
    // Sans ce garde-fou, un déplacement de fichier rendrait toutes les fiches
    // suivantes vertes pour la pire des raisons : elles ne liraient plus rien.
    expect(existsSync(chemin)).toBe(true);
  });
});

describe('① le site a adopté le parcours du téléphone (D96 1A)', () => {
  const source = (): string => lire(FORM_WEB);

  it('deux étapes nommées, l’adresse puis le mot de passe', () => {
    expect(source()).toContain('type Step = "identifier" | "password"');
  });

  it('la confirmation d’adresse a DISPARU des deux fronts, et le doublon avec elle', () => {
    /**
     * **Ce que ces fiches ont épinglé, puis dû désépingler.** La fenêtre de
     * confirmation avait une raison réelle (D161 1B) : avec l'anti-énumération,
     * une faute de frappe produit un code qui n'arrive jamais, en silence. Mais
     * elle était posée sur le chemin du MOT DE PASSE, où le refus arrive en
     * trois cents millisecondes — et le bouton qui la contournait menait au
     * même écran, deux lignes plus bas.
     *
     * *Un parcours qui propose deux fois la même porte fait douter de la
     * différence entre les deux.* La vérification d'adresse vit désormais à
     * l'écran de saisie du code, qui l'affiche avec sa sortie : même
     * protection, un geste de moins.
     */
    for (const chemin of [FORM_WEB, ECRAN_IDENTIFIANT]) {
      const s = lire(chemin);
      expect(s).not.toContain('confirmBody');
      expect(s).not.toContain('confirmYes');
    }
    // Et la clé n'existe plus dans aucun des quatre dictionnaires.
    for (const front of [WEB, MOBILE]) {
      for (const locale of LOCALES) {
        expect(Object.keys(login(front, locale))).not.toContain('confirmBody');
      }
    }
  });

  it('les DEUX portes e-mail sont nommées, et aucune ne s’appelle « Continuer » tout court', () => {
    /**
     * L'écran proposait « Continuer » (qui menait au mot de passe) PUIS
     * « Continuer avec e-mail et mot de passe » (qui y menait aussi). Les deux
     * portes sont désormais nommées par leur destination, et la clé `continue`
     * a quitté les dictionnaires.
     */
    for (const chemin of [FORM_WEB, ECRAN_IDENTIFIANT]) {
      const s = lire(chemin);
      expect(s).toContain('methodPassword');
      expect(s).toMatch(/loginCode\.entry|codeEntry/);
    }
    for (const front of [WEB, MOBILE]) {
      for (const locale of LOCALES) {
        expect(Object.keys(login(front, locale))).not.toContain('continue');
      }
    }
  });

  it('les fournisseurs sociaux sont SOUS les portes e-mail, séparés par « ou »', () => {
    /**
     * L'ordre porte une affirmation : *coller le social au champ ferait croire
     * que l'adresse lui est nécessaire ; le placer au-dessus ferait croire
     * qu'il faut faire les deux.* On vérifie donc la position RELATIVE, sur les
     * deux fronts.
     */
    const siteS = lire(FORM_WEB);
    const porteSite = siteS.indexOf('{t("methodPassword")}');
    const googleSite = siteS.indexOf('<GoogleSignInButton');
    expect(porteSite).toBeGreaterThan(-1);
    expect(googleSite).toBeGreaterThan(porteSite);

    const telS = lire(ECRAN_IDENTIFIANT);
    const porteTel = telS.indexOf("t('login.methodPassword')");
    const socialTel = telS.indexOf('fournisseursDe(PLATEFORME)');
    expect(porteTel).toBeGreaterThan(-1);
    expect(socialTel).toBeGreaterThan(porteTel);
  });
});

describe('② le site lit le CODE du refus, plus jamais son message (D96 4A)', () => {
  it('les dix-huit chaînes anglaises normalisées ont disparu', () => {
    const s = lire(FORM_WEB);
    expect(s).not.toContain('localizeLoginError');
    expect(s).not.toContain('normalizeMessage');
    expect(s).not.toContain('request failed with status code 401');
    expect(s).not.toContain('invalid email or password');
  });

  it('il lit `details.code`, et ne devine rien quand il n’y en a pas', () => {
    expect(lire(FORM_WEB)).toContain('readLoginErrorCode');
    expect(lire(CODES_WEB)).toContain('typeof code === "string" ? code : null');
  });

  it('CHAQUE code connu a sa phrase dans les deux dictionnaires du site', () => {
    // La clé est CALCULÉE (`t(\`errors.${code}\`)`) : ni `tsc` (un gabarit se
    // type toujours), ni le contrôle i18n de la CI (il compare FR et EN entre
    // EUX, pas aux clés que le code demande) ne verraient le trou. Une clé
    // absente fait lire le CHEMIN de la clé à l'Expéditeur — le défaut trouvé
    // sur le paiement (payment-i18n).
    // **La fiche vise l'USAGE, pas l'orthographe** (défaut corrigé le 03/12). Elle
    // ramassait TOUTE constante en capitales du fichier — y compris, depuis D158 PR 4,
    // `LOGIN_CODE_ENTRY_CODES`, qui nomme précisément les refus que cet écran NE traduit
    // PAS (ils appartiennent à `OtpVerifyView`, sous `auth.otp`). Elle exigeait donc des
    // clés que le code ne demande jamais. On part maintenant des DEUX listes que l'écran
    // de connexion traduit lui-même, nommées une par une.
    const listeDuSite = (nom: string): string[] => {
      const bloc = new RegExp(`export const ${nom} = \\[([^\\]]*)\\] as const;`).exec(lire(CODES_WEB));
      if (bloc === null) throw new Error(`liste ${nom} introuvable dans auth-error-codes.ts`);
      return [...bloc[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    };
    const codes = [...listeDuSite('LOGIN_ERROR_CODES'), ...listeDuSite('LOGIN_CODE_REFUSAL_CODES')];
    expect(codes).toContain('INVALID_CREDENTIALS');
    expect(codes).toContain('TOO_MANY_REQUESTS_FROM_IP'); // D158 PR 4
    // Et les refus délégués à l'écran de saisie n'y sont PAS : c'est la distinction que
    // l'ancienne version effaçait.
    expect(codes).not.toContain('OTP_INCORRECT');
    for (const locale of LOCALES) {
      for (const code of codes) {
        expect(erreurs(WEB, locale)).toHaveProperty(code);
      }
    }
  });

  it('les trois refus que le mobile connaît disent la MÊME chose des deux côtés', () => {
    for (const locale of LOCALES) {
      for (const code of ['INVALID_CREDENTIALS', 'TOO_MANY_ATTEMPTS', 'ACCOUNT_SUSPENDED']) {
        expect(erreurs(WEB, locale)[code]).toBe(erreurs(MOBILE, locale)[code]);
      }
    }
  });
});

describe('③ la politique de mot de passe ne se vérifie pas sur la connexion (D96 5A)', () => {
  it('aucune longueur minimale dans le formulaire du site', () => {
    // Elle refusait d'ESSAYER un mot de passe ancien, et renseignait un
    // attaquant sur la politique — pour un gain nul, le serveur étant seul
    // juge. Le mobile ne vérifie que le vide.
    const s = lire(FORM_WEB);
    expect(s).not.toContain('minLength');
    expect(s).not.toMatch(/at least 8 characters/);
  });

  it('le mobile non plus', () => {
    expect(lire(ECRAN_MOT_DE_PASSE)).not.toContain('minLength');
  });
});

describe('④ la pastille de sécurité ne revient sur aucun des deux fronts (D91 1A)', () => {
  it('plus de clé `badge` dans les dictionnaires de connexion du mobile', () => {
    for (const locale of LOCALES) {
      expect(login(MOBILE, locale)).not.toHaveProperty('badge');
    }
  });

  it('plus un mot d’auto-décernement dans les sources', () => {
    for (const chemin of [FORM_WEB, ECRAN_IDENTIFIANT, ECRAN_MOT_DE_PASSE]) {
      const s = lire(chemin);
      expect(s).not.toContain('Connexion sécurisée');
      expect(s).not.toContain('Secure connection');
      expect(s).not.toContain('Secure sign-in');
    }
  });
});

describe('⑤ un seul discours, mot pour mot (D96 6A)', () => {
  it.each(LOCALES)('les textes partagés sont identiques en %s', (locale) => {
    const site = login(WEB, locale);
    const telephone = login(MOBILE, locale);
    for (const cle of TEXTES_PARTAGES) {
      expect(`${cle}: ${site[cle]}`).toBe(`${cle}: ${telephone[cle]}`);
    }
  });

  it('les textes du site ne sont plus des ternaires dans le composant', () => {
    const s = lire(FORM_WEB);
    expect(s).not.toContain('function buildCopy');
    expect(s).not.toContain('const fr = lang === "fr"');
    expect(s).not.toContain('useUiPreferences');
  });
});

/**
 * Le chargement des boutons a changé de forme le 13/11/2026, sur arbitrage à
 * l'écran : les trois points animés remplacent le libellé effacé + disque
 * centré de D95 4A. Ce qui est CONSERVÉ de D95, et qui compte plus que
 * l'effet lui-même : le libellé ne change pas, la largeur du bouton ne bouge
 * pas, et `aria-busy` reste le seul canal pour les lecteurs d'écran.
 *
 * Ce qui est GAGNÉ : le motif ne vit plus recopié dans les cinq formulaires
 * (il avait déjà dérivé — disque 16 px dans trois fichiers, 18 px dans deux
 * autres) mais dans UN composant, `components/ui/LoadingDots.tsx`.
 */
/**
 * Le bloc du bouton QUI TRAVAILLE : celui dont le `type="submit"` porte un
 * `aria-busy`. On ne prend pas « le premier bouton du fichier » : depuis D96,
 * `LoginForm` en a DEUX — « Continuer » (étape 1, aucune attente, puisque le
 * passage à l'étape du mot de passe est local) et « Se connecter » (étape 2).
 * La première écriture de cette aide visait le premier : elle est partie au
 * rouge sur l'étape 1, le 13/11.
 */
function blocDuBouton(source: string): string {
  let i = source.indexOf('type="submit"');
  while (i >= 0) {
    const bloc = source.slice(i, source.indexOf('</button>', i));
    if (bloc.includes('aria-busy')) return bloc;
    i = source.indexOf('type="submit"', i + 1);
  }
  throw new Error('aucun bouton d’envoi avec aria-busy dans ce fichier');
}

/**
 * Le chargement des boutons a été arbitré À L'ÉCRAN le 13/11/2026, après avoir
 * vu quatre dispositions dans le simulateur et dans le navigateur : libellé
 * remplacé par un libellé d'attente, points animés à droite, points animés à
 * gauche avec le libellé conservé, et enfin celle-ci — **le spinner PREND la
 * place du libellé, centré**. C'est la seule qui a été retenue après l'avoir
 * vue, et c'est la leçon du lot : sur un effet d'interface, une capture vaut
 * trois raisonnements.
 *
 * Ce que ces fiches gardent n'est donc PAS l'effet (il a changé quatre fois en
 * un jour) mais ce qui doit rester vrai quel qu'il soit :
 *   ① le bouton ne change pas de taille pendant l'attente ;
 *   ② il garde son NOM pour un lecteur d'écran, alors que son texte visible
 *     disparaît — `accessibilityLabel` sur le téléphone, `sr-only` sur le
 *     site. C'est le seul coût réel de cette disposition, et il est payé ;
 *   ③ les deux fronts attendent de la même façon.
 *
 * Et une dette refermée au passage : avant ce jour, AUCUNE fiche n'épinglait
 * l'indicateur d'attente. D95 avait pu remplacer les points du téléphone par
 * un spinner système sans que rien ne le signale.
 */
describe('⑥ le bouton qui travaille : la vague prend la place du mot (13/11)', () => {
  const KIT = join(MOBILE, 'src/components/auth/auth-kit.tsx');
  const COMPOSANT_WEB = join(WEB, 'src/components/ui/LoadingDots.tsx');

  it('le téléphone : la vague native, et le libellé cède la place', () => {
    const kit = lire(KIT);
    expect(kit).toContain('function LoadingDots');
    expect(kit).toContain('<LoadingDots color={palette.ctaLabel} />');
    // `Animated` natif : la condition pour que l'animation tourne hors du fil JS.
    expect(kit).toContain('useNativeDriver: true');
    expect(kit).not.toMatch(/<ActivityIndicator/);
    expect(kit).not.toMatch(/^\s*ActivityIndicator,$/m);
  });

  it('le site : la vague aussi, et plus aucun disque sur le CTA', () => {
    const s = lire(FORM_WEB);
    const bouton = blocDuBouton(s);
    expect(bouton).toContain('<LoadingDots />');
    expect(bouton).toContain('aria-busy');
    expect(bouton).not.toContain('animate-spin');
    expect(bouton).not.toContain('ctaLoading');
    expect(bouton).not.toContain('opacity-0');
  });

  it('② le bouton garde son NOM quand son texte s’en va', () => {
    // Le seul coût réel de cette disposition, et il est payé des deux côtés :
    // sans ça, un lecteur d'écran n'annonce plus que « bouton » pendant
    // toute l'attente.
    const kit = lire(KIT);
    expect(kit).toContain('accessibilityLabel={label}');
    expect(kit).toContain('accessibilityState={{ busy: pending');
    expect(lire(FORM_WEB)).toContain('className="sr-only"');
  });

  it('① le bouton ne change pas de taille pendant l’attente', () => {
    const kit = lire(KIT);
    // Téléphone : hauteur du CTA fixée, et la rangée de points porte la
    // hauteur exacte de la ligne du libellé.
    expect(kit.slice(kit.indexOf('  cta: {'), kit.indexOf('  dimmed'))).toMatch(/height: AuthFieldHeight/);
    expect(kit.slice(kit.indexOf('dotsRow: {'), kit.indexOf('dot: {'))).toMatch(/height: 24/);
    // Site : bouton en pleine largeur, insensible à son contenu.
    expect(lire(FORM_WEB)).toMatch(/w-full/);
  });

  /**
   * ③ Les DEUX fronts attendent de la même façon — et ici ce n'est pas une
   * formule : les mesures de la vague sont RECOPIÉES d'un front à l'autre
   * (trois points, cycle 900 ms, décalage 150 ms, montée 4 px, grossissement
   * 0,85 → 1,15, opacité 0,35 → 1). Deux implémentations d'une même règle
   * divergent toujours : c'est `maskEmail` (D92), la lecture des refus (D96)
   * et la liste des pages d'auth (D93). Ces fiches comparent les chiffres.
   */
  it.each([
    ['trois points', /DOT_COUNT = 3/, /length: DOT_COUNT = 3|DOT_COUNT = 3/],
    ['décalage de 150 ms', /DOT_STAGGER_MS = 150/, /DOT_STAGGER_MS = 150/],
  ])('③ %s, des deux côtés', (_quoi, motifMobile, motifWeb) => {
    expect(lire(KIT)).toMatch(motifMobile);
    expect(lire(COMPOSANT_WEB)).toMatch(motifWeb);
  });

  it('③ la course de la vague est la même des deux côtés', () => {
    const kit = lire(KIT);
    expect(kit).toMatch(/outputRange: \[0, -4\]/);
    expect(kit).toMatch(/outputRange: \[0\.85, 1\.15\]/);
    expect(kit).toMatch(/outputRange: \[0\.35, 1\]/);
    expect(kit).toMatch(/DOT_CYCLE_MS = 900/);

    const css = lire(join(WEB, 'src/app/global.css'));
    expect(css).toContain('@keyframes yambaDot');
    expect(css).toMatch(/translateY\(-4px\) scale\(1\.15\)/);
    expect(css).toMatch(/translateY\(0\) scale\(0\.85\)/);
    expect(css).toMatch(/opacity: 0\.35/);
    expect(css).toMatch(/animation: yambaDot 900ms/);
    // Mouvement réduit : on retire le mouvement, pas le signal.
    expect(css).toContain('prefers-reduced-motion');
  });
});

describe('⑦ les liens secondaires se désignent par la couleur, pas par la graisse', () => {
  it('le mobile n’a plus de gras sur « Oublié ? »', () => {
    /**
     * **Cette fiche gardait DEUX liens ; il n'en reste qu'un.** « Modifier » a disparu
     * avec la puce d'adresse : le champ de l'écran mot de passe est désormais pré-rempli
     * et modifiable sur place, parce qu'un `<Text>` ne peut pas servir d'identifiant à un
     * gestionnaire de mots de passe.
     *
     * *Une fiche qui rétrécit doit dire pourquoi*, sinon le prochain lecteur croit à un
     * oubli et « rétablit » la garde sur un style qui n'existe plus. La règle D91 5A, elle,
     * n'a pas bougé d'un pouce : un lien secondaire se désigne par sa COULEUR.
     */
    const s = lire(ECRAN_MOT_DE_PASSE);
    expect(s).not.toContain('changeEmail');
    const debut = s.indexOf('  forgotLink: {');
    expect(debut).toBeGreaterThan(-1);
    const corps = s.slice(debut, s.indexOf('\n  },', debut));
    expect(corps).toContain('Font.medium');
    expect(corps).not.toContain('Font.bold');
  });

  it('le site non plus', () => {
    const s = lire(FORM_WEB);
    const debut = s.indexOf('const linkSubtle');
    expect(debut).toBeGreaterThan(-1);
    const corps = s.slice(debut, s.indexOf(';', debut));
    expect(corps).not.toContain('font-semibold');
    expect(corps).not.toContain('font-bold');
  });
});

describe('⑧ les deux fronts allument leur bouton sur la MÊME règle', () => {
  it('la regex d’adresse est la même des deux côtés', () => {
    // Le serveur reste seul juge (RG-MOB-1) : ceci n'allume qu'un bouton.
    // Mais deux règles différentes donneraient deux écrans qui ne
    // s'allument pas au même moment, pour la même adresse.
    const REGEX = String.raw`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`;
    expect(lire(FORM_WEB)).toContain(REGEX);
    expect(lire(join(MOBILE, 'src/lib/email.ts'))).toContain(REGEX);
  });
});

describe('⑨ les deux fronts traduisent les MÊMES refus de connexion (lot ①a)', () => {
  /**
   * **L'écart ne se lisait pas, il se COMPTAIT** : quatre codes côté site
   * (`LOGIN_ERROR_CODES`, depuis D96), **trois** côté téléphone — `MISSING_FIELDS`
   * manquait. Un champ vide parvenu au serveur rendait donc, sur le téléphone,
   * « Email and password are required! » en anglais sous une interface française,
   * parce que l'écran retombait sur `err.message`.
   *
   * Les cinq fiches de parité existantes comparaient les textes, les clés, l'ordre
   * et les règles — **jamais l'APPARTENANCE des deux listes**. C'est la variante
   * D101/D102 appliquée aux refus : *un contrat se vérifie dans les deux sens,
   * et une liste fermée est un contrat.*
   */
  const listeDuSite = (nom: string): string[] => {
    const bloc = new RegExp(`export const ${nom} = \\[([^\\]]*)\\] as const;`).exec(lire(CODES_WEB));
    if (bloc === null) throw new Error(`liste ${nom} introuvable`);
    return [...bloc[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  };

  /** La liste du téléphone vit DANS son écran — lue, jamais importée (D93). */
  const listeDuTelephone = (): string[] => {
    const bloc = /const TRANSLATED_ERROR_CODES = new Set\(\[([^\]]*)\]\)/.exec(
      lire(ECRAN_MOT_DE_PASSE)
    );
    if (bloc === null) throw new Error('TRANSLATED_ERROR_CODES introuvable');
    return [...bloc[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  };

  it('les deux listes ont les mêmes membres', () => {
    expect([...listeDuTelephone()].sort()).toEqual([...listeDuSite('LOGIN_ERROR_CODES')].sort());
  });

  it('et elles en ont au moins quatre — un balayage prouve qu’il a balayé', () => {
    expect(listeDuTelephone().length).toBeGreaterThanOrEqual(4);
  });

  it.each(LOCALES)('%s — chaque code traduit a sa phrase sur le téléphone', (locale) => {
    const dico = erreurs(MOBILE, locale);
    for (const code of listeDuTelephone()) {
      expect(typeof dico[code]).toBe('string');
      expect(String(dico[code]).length).toBeGreaterThan(5);
      // Jamais l'identifiant technique sous les yeux du membre (défaut D83).
      expect(String(dico[code])).not.toContain(code);
    }
  });

  it("aucun des deux fronts ne retombe plus sur le message du serveur", () => {
    /**
     * **La propriété du lot, et elle se tient des deux côtés.** Le téléphone
     * rendait `err.message` dans trois écrans ; le site le rendait par quatre
     * chemins (`getApiErrorMessage`, `apiMessage`, `errorText`, lectures en
     * ligne). On vérifie l'ABSENCE, commentaires dépouillés — *viser la graphie
     * au lieu de l'usage est la faute payée cinq fois ce mois-ci.*
     */
    const sansCommentaires = (src: string) =>
      src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

    for (const chemin of [ECRAN_MOT_DE_PASSE, join(MOBILE, 'src/app/(auth)/register.tsx'),
                          join(MOBILE, 'src/components/auth/otp-verify-view.tsx')]) {
      expect(sansCommentaires(lire(chemin))).not.toMatch(/return err\.message/);
    }
    expect(sansCommentaires(lire(FORM_WEB))).not.toMatch(/data\s*\??\.\s*message/);
  });
});
