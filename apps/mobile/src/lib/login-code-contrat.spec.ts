/**
 * login-code-contrat.spec.ts — ce que le téléphone sait ÉMETTRE et LIRE (D158, PR 3)
 * ====================================================================================
 * **La parité ne se mesure pas écran par écran, elle se mesure par le CONTRAT que chaque
 * front peut exercer** (D101, trouvé en découvrant que le mobile n'avait aucun moyen
 * d'envoyer un poids ; D102, en découvrant que cinq compteurs servis étaient jetés au
 * `JSON.parse`). Les fiches d'apparence restaient vertes dans les deux cas.
 *
 * Cette fiche pose donc les quatre questions que personne d'autre ne pose :
 *   ① les trois routes appelées sont-elles celles que le serveur MONTE ?
 *   ② la vérification demande-t-elle la livraison des jetons dans le CORPS (A201) ?
 *   ③ l'écran ADOPTE-t-il ces jetons au lieu de refaire une session à lui ?
 *   ④ l'écran LIT-il l'`expiresAt` du serveur (D157 1E), ou retombe-t-il sur une constante ?
 *
 * Elle lit les sources — jamais un `import` : `auth.api.ts` tire le client HTTP et
 * `expo-constants`, que le harnais (`testEnvironment: node`) ne sait pas charger, et un
 * import à travers la frontière des projets ferait BÂTIR auth-service avant les fiches du
 * mobile (D93 : `targetDefaults.test.dependsOn = ["^build"]`, 53,6 s mesurées).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const lire = (chemin: string) => readFileSync(resolve(__dirname, chemin), 'utf8');

const client = lire('./api/auth.api.ts');
const ecran = lire('../app/(auth)/login-code.tsx');
const entree = lire('../app/(auth)/login-password.tsx');
const routeur = lire('../../../auth-service/src/routes/auth.router.ts');

/** Les chemins que le serveur monte vraiment, lus dans son routeur. */
const routesMontees = new Set(
  [...routeur.matchAll(/router\.post\("([^"]+)"/g)].map((m) => m[1])
);

describe('① les trois routes appelées sont celles que le serveur monte', () => {
  it('le routeur serveur a bien été lu, et il monte des routes', () => {
    // Un balayage qui ne balaye rien est vert pour la pire raison.
    expect(routesMontees.size).toBeGreaterThan(10);
    expect(routesMontees.has('/auth/login')).toBe(true);
  });

  it.each(['/auth/login/code/request', '/auth/login/code/verify', '/auth/login/code/resend'])(
    '%s est appelée par le téléphone ET montée par le serveur',
    (route) => {
      expect(client).toContain(`'${route}'`);
      expect(routesMontees.has(route)).toBe(true);
    }
  );

  it('et le téléphone n’invente aucune quatrième route sous `/auth/login/code`', () => {
    const appelees = new Set([...client.matchAll(/'(\/auth\/login\/code\/[a-z]+)'/g)].map((m) => m[1]));
    expect([...appelees].sort()).toEqual([
      '/auth/login/code/request',
      '/auth/login/code/resend',
      '/auth/login/code/verify',
    ]);
  });
});

describe('② la vérification demande les jetons dans le CORPS (A201)', () => {
  it('`verifyLoginCode` envoie `x-token-delivery: body`', () => {
    const bloc = /export async function verifyLoginCode\([\s\S]*?\n}/.exec(client)?.[0] ?? '';
    expect(bloc).toContain("'x-token-delivery': 'body'");
    // Sans cet en-tête, le serveur pose des COOKIES — que l'app n'a pas — et rend un 200
    // sans jetons : une session fantôme, c'est-à-dire un écran de connexion qui réussit
    // et un membre qui n'est pas connecté.
    expect(bloc).toContain('Réponse de connexion par code sans jetons');
  });

  it('les deux routes qui ENVOIENT un code ne demandent aucun jeton : elles n’en rendent pas', () => {
    for (const nom of ['requestLoginCode', 'resendLoginCode']) {
      const bloc = new RegExp(`export async function ${nom}\\([\\s\\S]*?\\n}`).exec(client)?.[0] ?? '';
      expect(bloc.length).toBeGreaterThan(50);
      expect(bloc).not.toContain('x-token-delivery');
      expect(bloc).toContain('requireAuth: false'); // une porte d'entrée, par nature
    }
  });
});

describe('③ l’écran ADOPTE la session, il n’en fabrique pas une autre (D158 1I)', () => {
  it('il passe par `adopterLesJetons`, comme la connexion tierce (D144)', () => {
    expect(ecran).toContain('adopterLesJetons');
  });

  it('et il ne range aucun jeton lui-même', () => {
    // *Deux chemins qui ouvrent la même session doivent la peupler de la même façon* —
    // sinon la langue du compte ou la photo manquent d'un seul côté (D44, D88 5A).
    expect(ecran).not.toMatch(/storeSessionTokens|SecureStore|AsyncStorage/);
  });
});

describe('④ l’écran lit l’échéance du SERVEUR (D157 1E)', () => {
  it('`expiresAt` est passé à l’écran de saisie', () => {
    expect(ecran).toMatch(/expiresAt=\{expiresAt\}/);
  });

  it('et un renvoi REMPLACE l’échéance au lieu de garder l’ancienne', () => {
    // Un compte à rebours qui continue sur l'échéance du code précédent annonce une
    // expiration qui n'est plus la bonne — le défaut que D157 1E ferme à la source.
    const bloc = /const onResend = async \(\) => \{[\s\S]*?\n  \};/.exec(ecran)?.[0] ?? '';
    expect(bloc).toContain('setExpiresAt(nouvelle)');
    expect(bloc).toContain('setPendingLoginCode({ ...pending, expiresAt: nouvelle })');
  });

  it('le point d’entrée range l’échéance rendue par la demande', () => {
    expect(entree).toContain('setPendingLoginCode({ email: normalized, expiresAt, rememberMe: remember })');
  });
});

describe('le point d’entrée n’est pas la soumission du formulaire (D158 2A)', () => {
  it('le mot de passe reste le CTA ; le code est une alternative', () => {
    // En faire le geste par défaut enverrait un e-mail à chaque faute de frappe sur le
    // mot de passe. PR 5 arbitrera sa place parmi les alternatives ; ce qui ne doit pas
    // bouger, c'est qu'il ne soit pas la soumission.
    expect(entree).toMatch(/<AuthCta label=\{t\('login\.submit'\)\} onPressAction=\{onSubmit\}/);
    expect(entree).toMatch(/<TealLink[\s\S]*onPressAction=\{onDemanderUnCode\}/);
  });

  it('et il ne part pas deux fois : un envoi en cours bloque le second appui', () => {
    const bloc = /const onDemanderUnCode = async \(\) => \{[\s\S]*?\n  \};/.exec(entree)?.[0] ?? '';
    expect(bloc).toContain('if (pending || codePending) return;');
  });
});
