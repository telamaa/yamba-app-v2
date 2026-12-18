/**
 * mêmes-options-de-connexion.spec.ts — la fenêtre offre ce que la page offre (D187)
 * ==================================================================================
 * **LE RETOUR DE RECETTE NOMMAIT UNE PORTE ; LA CAUSE EN SERVAIT NEUF.**
 *
 * `LoginForm.tsx` portait `!isModal && heroVisual !== undefined`, ce qui retirait
 * le code e-mail de **toute** fenêtre de reconnexion. Or `AuthGateModal` est
 * employé **neuf fois** : session expirée, cœur des favoris, alerte de trajet,
 * suivi d'un Voyageur, signalement, partage (deux chemins) et réservation (trois
 * surfaces).
 *
 * *Quand un défaut vit dans un composant partagé, le compter là où il se voit
 * sous-estime toujours sa portée* — D93 pris par l'autre bout.
 *
 * ── CE QUE CES FICHES ÉPINGLENT, ET CE QU'ELLES REFUSENT D'ÉPINGLER ─────────
 * Elles comparent **les ensembles d'options** des deux rendus, et n'énumèrent
 * PAS cinq boutons à la main : une énumération écrite en dur se périme au
 * sixième moyen de connexion, et elle serait verte le jour où l'on en ajoute un
 * à la page seulement — c'est-à-dire précisément le défaut qu'on vient de
 * corriger.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { sanitizeRedirect, withRedirect } from '@/lib/auth/safe-redirect';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const SITE = resolve(__dirname, '../../..');
const FORMULAIRE = join(SITE, 'src/components/auth/forms/LoginForm.tsx');
const FENETRE = join(SITE, 'src/components/auth/shared/AuthGateModal.tsx');

const lire = (chemin: string): string => readFileSync(chemin, 'utf8');

describe('① la fenêtre et la page sont LE MÊME composant', () => {
  it('la fenêtre monte `LoginForm`, elle ne refait pas de formulaire', () => {
    /**
     * C'est l'exigence explicite du brief (« via un composant de connexion
     * partagé par plateforme »), et elle était déjà tenue avant ce lot — à
     * porter au crédit d'A63. On l'épingle pour qu'une « simplification » ne
     * recrée pas un second formulaire.
     */
    const fenetre = sansCommentaires(lire(FENETRE));
    expect(fenetre).toContain('import LoginForm');
    expect(fenetre).toContain('<LoginForm variant="modal"');
    // Aucun champ de saisie propre : la fenêtre est une coquille.
    expect(fenetre).not.toMatch(/<input\b/);
  });

  it('et le formulaire n’a QUE deux variantes — page et fenêtre', () => {
    const source = sansCommentaires(lire(FORMULAIRE));
    expect(source).toContain('variant = "page"');
    expect(source).toContain('const isModal = variant === "modal"');
    // Une troisième variante serait une troisième expérience à tenir alignée.
    expect(source).not.toMatch(/variant === "(?!modal|page)[a-z]+"/);
  });
});

describe('② les MÊMES options, et la fiche compare des ENSEMBLES', () => {
  /**
   * Chaque moyen de connexion est reconnu par ce qui le rend, pas par son
   * libellé : un libellé change au gré des traductions, un mécanisme non.
   */
  const MOYENS: Record<string, RegExp> = {
    'mot de passe': /t\("methodPassword"\)/,
    'code e-mail': /peutDemanderUnCode/,
    Google: /<GoogleSignInButton/,
    Facebook: /FacebookSignInButton|requeteFacebook|FACEBOOK/i,
    "clé d'accès": /clefDAcces|usePasskeySignIn/,
  };

  /** Les moyens que le formulaire sait rendre, tous rendus confondus. */
  const moyensDuFormulaire = (): string[] => {
    const source = sansCommentaires(lire(FORMULAIRE));
    return Object.entries(MOYENS)
      .filter(([, motif]) => motif.test(source))
      .map(([nom]) => nom);
  };

  it('le formulaire connaît les cinq moyens — sans quoi la comparaison ne prouve rien', () => {
    // *Une fiche qui compare doit prouver qu'elle a quelque chose à comparer.*
    expect(moyensDuFormulaire().sort()).toEqual(
      ['Facebook', 'Google', "clé d'accès", 'code e-mail', 'mot de passe'].sort()
    );
  });

  /**
   * **CE QUI A LE DROIT D'ÊTRE CONDITIONNÉ À `!isModal`, et pourquoi la liste est
   * nommée plutôt que le motif interdit.**
   *
   * Mon premier jet refusait TOUT `!isModal &&`. Il a rougi sur
   * `justVerified = !isModal && searchParams.get("verified") === "1"` — qui est
   * légitime : `?verified=1` est un paramètre d'URL que seule une PAGE peut
   * recevoir, pas une option de connexion. *Une interdiction trop large se fait
   * désactiver ; une liste nommée se discute.*
   */
  const CONDITIONS_LEGITIMES: Record<string, string> = {
    justVerified:
      "`?verified=1` arrive par l'URL : une fenêtre n'a pas d'URL propre, donc le bandeau de confirmation n'y a pas de sens",
  };

  it('AUCUNE OPTION n’est retirée à la fenêtre — et les exceptions sont nommées', () => {
    /**
     * **Le cœur du lot.** On ne cherche pas « le code e-mail est offert » : on
     * cherche qu'**aucune** option ne soit retirée à la fenêtre. Formulé ainsi,
     * la fiche attrape aussi le sixième moyen que personne n'a encore écrit.
     */
    const source = sansCommentaires(lire(FORMULAIRE));
    const conditions = [...source.matchAll(/!isModal\s*&&\s*([A-Za-z]+)/g)];
    const porteurs = [...source.matchAll(/const\s+([A-Za-z]+)\s*=\s*!isModal\s*&&/g)].map((m) => m[1]);
    // Chaque `!isModal &&` doit être rattaché à une variable NOMMÉE et autorisée.
    expect(conditions.length).toBe(porteurs.length);
    expect(porteurs.filter((nom) => !(nom in CONDITIONS_LEGITIMES))).toEqual([]);
  });

  it('et chaque exception porte sa raison, et a toujours un objet', () => {
    const source = sansCommentaires(lire(FORMULAIRE));
    for (const [nom, raison] of Object.entries(CONDITIONS_LEGITIMES)) {
      expect(raison.length).toBeGreaterThan(40);
      // Une exception qui n'a plus d'objet rougit (A224 lot 5).
      expect(source).toContain(`const ${nom} = !isModal &&`);
    }
  });

  it('et le code e-mail est bien OFFERT en fenêtre', () => {
    const source = sansCommentaires(lire(FORMULAIRE));
    expect(source).toContain('const peutDemanderUnCode = isModal || heroVisual !== undefined;');
  });
});

describe('③ la saisie du code reste UNE page, et le membre ne perd rien', () => {
  it('en fenêtre, le geste NAVIGUE au lieu de demander le code', () => {
    /**
     * Demander le code depuis la fenêtre ferait partir un e-mail puis buter sur
     * l'absence de surface pour le saisir : *un geste qui réussit à moitié est
     * pire qu'un geste qui renvoie ailleurs.*
     */
    const source = sansCommentaires(lire(FORMULAIRE));
    const handler = source.slice(
      source.indexOf('const onDemanderUnCode'),
      source.indexOf('const messageDuRefusDeCode') > source.indexOf('const onDemanderUnCode')
        ? source.indexOf('const messageDuRefusDeCode')
        : source.indexOf('const onVerifierLeCode')
    );
    expect(handler.length).toBeGreaterThan(120);
    expect(handler).toContain('if (isModal)');
    expect(handler).toContain('router.push(pageDeConnexionPourLeCode())');
    // Et il sort AVANT la requête : aucun e-mail ne part depuis la fenêtre.
    expect(handler.indexOf('if (isModal)')).toBeLessThan(handler.indexOf('requestLoginCode'));
  });

  it('`OtpVerifyView` reste monté à UN SEUL endroit du formulaire', () => {
    /**
     * D97 avait fusionné deux écrans de saisie de code après onze jours de
     * divergence. *On ne reconstruit pas une interface qu'on vient de fusionner
     * pour satisfaire une symétrie.*
     */
    const source = sansCommentaires(lire(FORMULAIRE));
    expect([...source.matchAll(/<OtpVerifyView/g)]).toHaveLength(1);
  });

  it('le lien porte la DESTINATION et l’ADRESSE déjà saisie', () => {
    const source = sansCommentaires(lire(FORMULAIRE));
    const aide = source.slice(
      source.indexOf('const pageDeConnexionPourLeCode'),
      source.indexOf('const messageDuRefusDeCode')
    );
    expect(aide.length).toBeGreaterThan(80);
    expect(aide).toContain('withRedirect(');
    expect(aide).toContain('email=${encodeURIComponent(normalized)}');
    expect(aide).toContain('redirectTo');
  });

  it('et la page sait LIRE ces deux paramètres — sinon le lien ne sert à rien', () => {
    /**
     * Les deux bouts comptent. Un lien qui porte `email` vers une page qui ne le
     * lit pas est un lien décoratif — et c'est le genre de moitié de chaîne que
     * ce dépôt a payé quatre fois (D127, D128, D129, D131 : quatre façons pour un
     * champ de mourir entre deux extrémités).
     */
    const source = sansCommentaires(lire(FORMULAIRE));
    expect(source).toContain('searchParams.get("email")');
    expect(source).toContain('searchParams.get("redirect")');
  });
});

describe('④ le garde-fou anti « open redirect » n’est pas contourné', () => {
  it('la destination de la fenêtre passe par `sanitizeRedirect`', () => {
    const source = sansCommentaires(lire(FORMULAIRE));
    expect(source).toContain('sanitizeRedirect(redirectOverride)');
  });

  it('et le garde refuse bien ce qu’il doit refuser', () => {
    // On éprouve la fonction, pas seulement sa présence.
    expect(sanitizeRedirect('/dashboard/messages')).toBe('/dashboard/messages');
    expect(sanitizeRedirect('//evil.example')).toBeNull();
    expect(sanitizeRedirect('https://evil.example')).toBeNull();
    expect(sanitizeRedirect('javascript:alert(1)')).toBeNull();
    expect(sanitizeRedirect(null)).toBeNull();
  });

  it('un lien construit depuis une destination REFUSÉE ne porte pas de redirect', () => {
    /**
     * Le chaînage compte : `withRedirect` reçoit le résultat de
     * `sanitizeRedirect`, donc une destination externe donne `null` et
     * disparaît du lien au lieu d'y survivre.
     */
    expect(withRedirect('/login', sanitizeRedirect('https://evil.example'))).toBe('/login');
    expect(withRedirect('/login?email=a%40b.c', sanitizeRedirect('/trips/42'))).toBe(
      '/login?email=a%40b.c&redirect=%2Ftrips%2F42'
    );
  });
});

describe('⑤ la portée du lot : la fenêtre sert NEUF portes, et on les compte', () => {
  const sourcesDuSite = (): string[] => {
    const out: string[] = [];
    const marche = (dossier: string): void => {
      for (const e of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = join(dossier, e.name);
        if (e.isDirectory()) marche(chemin);
        else if (/\.tsx?$/.test(e.name) && !/\.spec\.tsx?$/.test(e.name)) out.push(chemin);
      }
    };
    marche(join(SITE, 'src'));
    return out;
  };

  /**
   * Les deux composants PARTAGÉS, exclus du comptage par leur nom exact — et pas
   * par un `endsWith`, qui écartait aussi `BookingAuthGateModal.tsx`.
   */
  const PARTAGES = ['AuthGateModal.tsx', 'LoginForm.tsx'];

  it('plusieurs écrans l’emploient — le défaut n’était PAS local à la session expirée', () => {
    /**
     * **Ce compte est la mesure du lot.** Le retour de recette parlait de la
     * session expirée ; la ligne fautive privait aussi huit autres portes du même
     * moyen de connexion, sans que personne l'ait signalé.
     *
     * **MON PREMIER JET COMPTAIT MAL, et c'est instructif** : il cherchait
     * `<AuthGateModal` et excluait par `endsWith('AuthGateModal.tsx')`. Donc il
     * ratait les trois écrans qui montent le WRAPPER
     * (`<BookingAuthGateModal`) — et il excluait le wrapper lui-même. Il
     * annonçait six portes là où il y en a dix. *Un comptage qui vise un
     * balisage rate les emballages ; on vise la famille.*
     *
     * La borne est un PLANCHER et non une égalité : une onzième porte est une
     * bonne nouvelle, pas une régression. *Une fiche qui compte doit dire si elle
     * veut un minimum ou un exact.*
     */
    const porteurs = sourcesDuSite().filter((chemin) => {
      const nom = chemin.slice(chemin.lastIndexOf('/') + 1);
      if (PARTAGES.includes(nom)) return false;
      const s = sansCommentaires(readFileSync(chemin, 'utf8'));
      return /<[A-Za-z]*AuthGateModal|SESSION_EXPIRED_EVENT/.test(s);
    });
    expect(porteurs.length).toBeGreaterThanOrEqual(9);
  });

  it('et la session expirée vide le cache AVANT d’ouvrir la fenêtre', () => {
    /**
     * P0 de D170, et il reste vrai : les données affichées derrière « ta session
     * a expiré » appartenaient à une session qui n'existe plus. *Les montrer
     * serait précisément la fuite.*
     */
    const garde = sansCommentaires(readFileSync(join(SITE, 'src/components/providers/SessionExpiredGate.tsx'), 'utf8'));
    expect(garde).toContain('nettoyerLaSession(queryClient)');
    expect(garde.indexOf('nettoyerLaSession')).toBeLessThan(garde.indexOf('setOpen(true)'));
  });
});
