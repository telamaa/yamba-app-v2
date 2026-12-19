/**
 * versements-natifs.spec.ts — le compte de versement, des deux côtés (D168 lot 1b)
 * =================================================================================
 * Le lot 1a a donné au serveur un verdict unique sur cinq états. Ce lot-ci le
 * met à l'écran sur les trois plateformes. Ce que ces fiches gardent n'est donc
 * pas un rendu — le harnais ne rend aucun composant (A223) — mais les quatre
 * choses qui, dans ce dépôt, ont déjà dérivé en silence :
 *
 * ① la LISTE des états, recopiée du serveur dans deux fichiers de front ;
 * ② les clés i18n CALCULÉES (`etats.${statut}.titre`), invisibles à `tsc`
 *    comme au contrôle i18n de la CI — l'angle mort de D83 ;
 * ③ la constante du rebond `yamba://versements`, écrite en DEUX endroits
 *    sans rien qui l'oblige — le défaut de D110 ;
 * ④ le fait que l'écran soit ATTEIGNABLE, qui est tout l'objet du lot.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  APPARENCE_INCONNUE,
  GESTES_DE_VERSEMENT,
  STATUTS_DE_VERSEMENT,
  TONS_DE_VERSEMENT,
  apparenceDeVersement,
  cleDeLEtat,
  estUnStatutDeVersement,
  nombreDExigences,
} from '@/lib/etat-de-versement';
import {
  JOURS_DANCRAGE,
  RYTHMES_DE_VERSEMENT,
  lireLeCalendrier,
} from '@/lib/calendrier-de-versement'; // R41.14 ③ / D326
import { TONS } from '@/lib/ton-du-statut';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const SERVEUR = resolve(MOBILE, '../auth-service');

const lire = (racine: string, chemin: string): string =>
  readFileSync(join(racine, chemin), 'utf8');

/**
 * Le code SANS ses commentaires. **Toute fiche qui cherche une ABSENCE passe par
 * ici**, et c'est la sixième fois que ce dépôt paie la leçon : viser le MOT
 * plutôt que l'USAGE échoue dès qu'un commentaire explique pourquoi le mot a
 * disparu. Les deux premières versions des fiches ⑤ ont rougi exactement
 * là-dessus — l'en-tête de `versements.tsx` écrit « ni WebView » et celui de
 * `StripeCallbackPage.tsx` cite `detailsSubmitted && chargesEnabled` pour dire
 * qu'il ne s'en sert plus. *Le détecteur contenait le défaut qu'il cherchait*
 * (A224 lot 5, D110).
 *
 * On retire d'abord les blocs de commentaire, puis les lignes de commentaire,
 * et seulement ensuite on cherche. (Le motif n'est pas écrit en clair ici : une
 * fermeture de bloc littérale dans ce texte fermerait CE commentaire — la suite
 * entière a refusé de se charger pour cette raison, une fois.)
 */

describe('① la liste des cinq états ne peut pas dériver du serveur', () => {
  /**
   * Lue au `readFileSync`, jamais importée : un `import` à travers une frontière
   * de projet est une dépendance de BUILD (D93) — `test.dependsOn = ["^build"]`
   * ferait compiler l'auth-service avant les fiches du mobile.
   */
  const regleServeur = lire(SERVEUR, 'src/utils/statut-de-versement.rules.ts');

  it('les cinq noms sont ceux du serveur, dans le même ordre', () => {
    const bloc = regleServeur.slice(
      regleServeur.indexOf('export const STATUTS_DE_VERSEMENT'),
      regleServeur.indexOf('export type StatutDeVersement')
    );
    // **Le décalage de début compte** : `slice(indexOf(x), indexOf(y))` sans lui
    // rend une chaîne VIDE, qui passe tous les `not.toContain` — une fiche verte
    // pour la pire raison (D98).
    expect(bloc.length).toBeGreaterThan(50);
    for (const statut of STATUTS_DE_VERSEMENT) {
      expect(bloc).toContain(`'${statut}'`);
    }
    // Et l'inverse : aucun état servi par le serveur n'est absent d'ici. C'est
    // CE sens-là qui attrape l'arrivée du sixième (`REFUSE`, nommé en dette).
    const nommesParLeServeur = [...bloc.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
    expect(nommesParLeServeur.length).toBe(STATUTS_DE_VERSEMENT.length);
    expect(new Set(nommesParLeServeur)).toEqual(new Set(STATUTS_DE_VERSEMENT));
  });

  it('les deux copies du front sont la MÊME, octet pour octet', () => {
    expect(lire(WEB, 'src/lib/etat-de-versement.ts')).toBe(
      lire(MOBILE, 'src/lib/etat-de-versement.ts')
    );
  });

  /**
   * ⛔ **R77.4 — LES QUATRE RÈGLES DE « MES VERSEMENTS », SUR LES DEUX FRONTS.**
   *
   * Même patron que `etat-de-versement.ts` juste au-dessus, et que
   * `pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts` : le module est
   * **dupliqué octet pour octet**, et une fiche compare les copies. Le site ne
   * peut pas importer celui du téléphone — *un `import` au travers d'une
   * frontière de projet est une dépendance de BUILD* (D93, 53,6 s mesurées).
   *
   * Le COMPORTEMENT, lui, n'est éprouvé qu'une fois (31 fiches côté mobile) :
   * la copie du site est couverte **par transitivité**, exactement comme D99
   * l'a établi. *Comparer deux fichiers garde leur ÉGALITÉ ; c'est l'autre
   * fiche qui garde la RÈGLE.*
   */
  it.each([
    ['synthese-des-versements'],
    ['lignes-de-versement'],
    ['etapes-du-virement'],
    ['mois-du-calendrier'],
  ])('⛔ versements/%s.ts est le MÊME fichier des deux côtés', (module) => {
    expect(lire(WEB, `src/lib/versements/${module}.ts`)).toBe(
      lire(MOBILE, `src/lib/versements/${module}.ts`)
    );
  });

  /**
   * ⛔ **R77.5 — LES MOTS DE LA BANQUE ONT UN SEUL DOMICILE, SUR LES DEUX FRONTS.**
   *
   * Mesuré le 19/12 : `finances.json#bank` (site) portait **neuf clés
   * identiques mot pour mot** à `banque.json` (téléphone), et R77.4 en avait
   * créé une **troisième** copie côté site sans le voir. *Deux copies des mêmes
   * phrases divergent* (D110) — et celle-ci avait déjà commencé : `finances`
   * avait gagné `lastPayoutAt` et `changedAt` que l'autre n'avait pas, **donc
   * le téléphone ne pouvait pas afficher la date d'arrivée** alors que le
   * serveur la sert depuis R41.13 ③.
   */
  it('⛔ `banque.json` est le MÊME fichier des deux côtés', () => {
    expect(lire(WEB, 'messages/fr/banque.json')).toBe(lire(MOBILE, 'messages/fr/banque.json'));
    expect(lire(WEB, 'messages/en/banque.json')).toBe(lire(MOBILE, 'messages/en/banque.json'));
  });

  it('⛔ et `finances.json` n’en garde AUCUNE copie', () => {
    // *Une source de vérité qui a un double n'est pas une source de vérité.*
    for (const langue of ['fr', 'en']) {
      const finances = JSON.parse(lire(WEB, `messages/${langue}/finances.json`)) as Record<string, unknown>;
      expect(finances.bank).toBeUndefined();
    }
  });

  it('⛔ et les deux dates servies sont bien DANS le dictionnaire', () => {
    // *Un fait servi, parsé, et jamais rendu est un fait que personne n'a.*
    for (const langue of ['fr', 'en']) {
      const banque = JSON.parse(lire(MOBILE, `messages/${langue}/banque.json`)) as Record<string, string>;
      expect(banque.lastPayoutAt).toMatch(/\{date\}/);
      expect(banque.changedAt).toMatch(/\{date\}/);
    }
  });

  /**
   * ⛔ **R77.5 — L'ARBITRAGE DE L'ÉTAPE BANCAIRE, ÉPINGLÉ DES DEUX CÔTÉS.**
   *
   * La maquette posait « Arrivée sur ton compte » **par virement**. Le modèle
   * refuse : *Stripe AGRÈGE, un virement bancaire couvre plusieurs transferts*
   * (R41.13 ③). La décision est donc : **trois étapes, et l'arrivée dite une
   * fois** — mais *refuser d'inventer un fait n'autorise pas à laisser la
   * question sans réponse*, d'où la phrase qui dit OÙ elle se suit.
   *
   * Cette fiche existe pour qu'on ne « corrige » pas la décision plus tard en
   * ajoutant l'étape manquante : elle l'interdit **et** exige son remplaçant.
   */
  it('⛔ aucun des deux écrans n’ajoute une étape d’arrivée PAR VIREMENT', () => {
    const ecrans = [
      lire(MOBILE, 'src/components/versements/ligne-de-virement.tsx'),
      lire(WEB, 'src/components/dashboard/versements/LigneDeVirement.tsx'),
    ].map((code) => sansCommentaires(code));
    for (const code of ecrans) {
      // Les clés d'étape sont fermées : aucune ne parle d'arrivée.
      expect(code).not.toMatch(/etapes\.(arrivee|arrival)/);
    }
  });

  it('⛔ …et les deux disent OÙ l’arrivée se suit', () => {
    for (const code of [
      lire(MOBILE, 'src/components/versements/ligne-de-virement.tsx'),
      lire(WEB, 'src/components/dashboard/versements/LigneDeVirement.tsx'),
    ]) {
      expect(sansCommentaires(code)).toContain('arriveeEnBanque');
    }
    for (const langue of ['fr', 'en']) {
      const dico = JSON.parse(lire(MOBILE, `messages/${langue}/versements.json`)) as {
        suivi: { arriveeEnBanque: string };
      };
      // La phrase doit dire la RAISON (le regroupement), pas seulement l'endroit.
      expect(dico.suivi.arriveeEnBanque).toMatch(/regroupe|groups/i);
    }
  });

  it('⛔ et aucune des quatre règles n’importe autre chose qu’une sœur', () => {
    /**
     * Le harnais du site comme celui du téléphone sont `testEnvironment: node`
     * (A223/A224) : un import de `react-native`, d'`axios` ou d'un `@packages`
     * les rendrait inchargeables. Seuls les imports **relatifs entre les quatre
     * modules** sont tolérés.
     */
    const fautifs: string[] = [];
    for (const module of ['synthese-des-versements', 'lignes-de-versement', 'etapes-du-virement', 'mois-du-calendrier']) {
      const code = sansCommentaires(lire(MOBILE, `src/lib/versements/${module}.ts`));
      for (const ligne of code.split('\n')) {
        const m = /^\s*import .* from '([^']+)'/.exec(ligne);
        if (m !== null && !m[1].startsWith('./')) fautifs.push(`${module} → ${m[1]}`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  it('et ce module reste SANS AUCUN import', () => {
    // A223 : le harnais `testEnvironment: node` doit pouvoir le charger, et
    // Metro ne doit pas tirer de code serveur dans le bundle.
    const code = sansCommentaires(lire(MOBILE, 'src/lib/etat-de-versement.ts'));
    expect(code).not.toMatch(/^\s*import /m);
  });
});

describe('② chaque état a son apparence, et l’inconnu ne propose RIEN', () => {
  it('les cinq états rendent un ton et un geste connus', () => {
    for (const statut of STATUTS_DE_VERSEMENT) {
      const a = apparenceDeVersement(statut);
      expect(TONS_DE_VERSEMENT).toContain(a.ton);
      expect(GESTES_DE_VERSEMENT).toContain(a.geste);
    }
  });

  it('les tons sont ceux de `ton-du-statut.ts`, pas un second vocabulaire', () => {
    // D110 — le premier jet de `etat-de-versement.ts` avait inventé « patience »
    // et « succes » pour dire ce que ce module disait déjà. *Une source de
    // vérité que l'on n'importe pas est un commentaire.*
    for (const ton of TONS_DE_VERSEMENT) {
      expect(Object.keys(TONS)).toContain(ton);
    }
  });

  it('`alerte` reste LIBRE : aucun des cinq états n’est un échec', () => {
    // Il est réservé au `REFUSE` nommé en dette. Un compte non configuré est un
    // compte qui n'a pas commencé, pas un compte rejeté — le peindre en rouge
    // alarmerait sur un geste jamais tenté.
    const tons = STATUTS_DE_VERSEMENT.map((s) => apparenceDeVersement(s).ton);
    expect(tons).not.toContain('alerte');
  });

  it('un état INCONNU n’offre aucun geste, et surtout pas « configurer »', () => {
    /**
     * **C'est la fiche la plus importante du fichier.** Le jour où le serveur
     * servira un sixième état, les applications déjà installées ne le
     * connaîtront pas. Retomber sur `configurer` enverrait dans un formulaire
     * d'inscription quelqu'un dont le compte vient d'être REFUSÉ.
     */
    for (const inconnu of ['REFUSE', 'SUSPENDU', '', 'actif', null, undefined, 42, {}]) {
      const a = apparenceDeVersement(inconnu);
      expect(a).toEqual(APPARENCE_INCONNUE);
      expect(a.geste).toBe('aucun');
    }
  });

  it('et il reçoit une clé i18n RÉELLE, pas un repli vide', () => {
    expect(cleDeLEtat('REFUSE')).toBe('inconnu');
    expect(cleDeLEtat(null)).toBe('inconnu');
    for (const statut of STATUTS_DE_VERSEMENT) expect(cleDeLEtat(statut)).toBe(statut);
  });

  it('`estUnStatutDeVersement` ne se laisse pas tromper par la casse', () => {
    expect(estUnStatutDeVersement('ACTIF')).toBe(true);
    expect(estUnStatutDeVersement('actif')).toBe(false);
    expect(estUnStatutDeVersement(' ACTIF ')).toBe(false);
  });
});

describe('② bis le nombre d’exigences se compte sans jamais les nommer', () => {
  it('additionne les trois listes sans compter deux fois', () => {
    // Stripe répète volontiers la même exigence dans `past_due` ET
    // `currently_due` : la compter deux fois annoncerait « 2 informations à
    // fournir » pour une seule pièce manquante.
    expect(
      nombreDExigences({
        dusMaintenant: ['individual.verification.document'],
        dusEnRetard: ['individual.verification.document'],
        erreurs: [],
      })
    ).toBe(1);
  });

  it('ignore le vide et les blancs', () => {
    expect(nombreDExigences({})).toBe(0);
    expect(nombreDExigences({ dusMaintenant: ['', '   '] })).toBe(0);
  });

  it('un compte peut réclamer une action SANS aucune exigence listée', () => {
    // Le cas `disabled_reason` sans `currently_due` : l'écran doit alors dire
    // sa phrase générique, pas « 0 information à fournir ».
    expect(nombreDExigences({ dusMaintenant: [], dusEnRetard: [], erreurs: [] })).toBe(0);
    expect(apparenceDeVersement('ACTION_REQUISE').geste).toBe('corriger');
  });
});

describe('③ les clés CALCULÉES existent dans les QUATRE dictionnaires', () => {
  /**
   * `tsc` ne voit rien (un gabarit se type toujours) et le contrôle i18n de la
   * CI compare FR et EN ENTRE EUX, jamais aux usages : une clé absente des deux
   * langues est verte partout et fait lire `versements.etats.ACTIF.titre` au
   * Voyageur. C'est l'angle mort mesuré par D83.
   */
  const dictionnaires = [
    ['mobile/fr', join(MOBILE, 'messages/fr/versements.json')],
    ['mobile/en', join(MOBILE, 'messages/en/versements.json')],
    ['site/fr', join(WEB, 'messages/fr/versements.json')],
    ['site/en', join(WEB, 'messages/en/versements.json')],
  ] as const;

  const CLES_DETAT = [...STATUTS_DE_VERSEMENT, 'inconnu'];

  it.each(dictionnaires)('%s porte les six états, titre ET texte', (_nom, chemin) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as {
      etats: Record<string, { titre?: string; texte?: string }>;
    };
    expect(Object.keys(dico.etats).sort()).toEqual([...CLES_DETAT].sort());
    for (const cle of CLES_DETAT) {
      expect(dico.etats[cle].titre?.length ?? 0).toBeGreaterThan(3);
      expect(dico.etats[cle].texte?.length ?? 0).toBeGreaterThan(20);
    }
  });

  it.each(dictionnaires)('%s porte les trois gestes qui ouvrent, et le tableau de bord', (_nom, chemin) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as {
      gestes: Record<string, string>;
    };
    for (const geste of GESTES_DE_VERSEMENT) {
      // `aucun` n'a pas de libellé : c'est l'absence de bouton, pas un bouton
      // intitulé « aucun ». Son absence est donc ATTENDUE, et vérifiée.
      if (geste === 'aucun') {
        expect(dico.gestes.aucun).toBeUndefined();
        continue;
      }
      expect(dico.gestes[geste]?.length ?? 0).toBeGreaterThan(5);
    }
    expect(dico.gestes.tableauDeBord?.length ?? 0).toBeGreaterThan(5);
  });

  it('les deux fronts servent les MÊMES phrases, dans les deux langues', () => {
    // Deux produits qui expliquent le même état différemment sont pires qu'un
    // produit qui ne l'explique pas.
    for (const langue of ['fr', 'en']) {
      expect(readFileSync(join(WEB, `messages/${langue}/versements.json`), 'utf8')).toBe(
        readFileSync(join(MOBILE, `messages/${langue}/versements.json`), 'utf8')
      );
    }
  });

  it('la phrase « à quoi ça sert » existe et nomme ce que Yamba ne voit pas', () => {
    // Le membre s'apprête à confier une pièce d'identité et un IBAN à un tiers.
    // *Un parcours de vérification sans sa raison se lit comme une intrusion.*
    const fr = JSON.parse(
      readFileSync(join(MOBILE, 'messages/fr/versements.json'), 'utf8')
    ) as { aQuoiCaSert: string };
    expect(fr.aQuoiCaSert.length).toBeGreaterThan(100);
    expect(fr.aQuoiCaSert).toMatch(/IBAN/);
    expect(fr.aQuoiCaSert).toMatch(/jamais/);
  });
});

describe('④ le rebond vers l’application s’écrit pareil des deux côtés', () => {
  const ecran = () => lire(MOBILE, 'src/app/versements.tsx');
  const rappel = () => lire(WEB, 'src/components/carrier/StripeCallbackPage.tsx');

  it('la même constante, littéralement', () => {
    // D110 — deux chaînes à garder en phase sans rien qui l'oblige. Elles ne
    // PEUVENT pas être partagées (frontière de projet, D93), donc c'est cette
    // fiche qui tient le rôle de la contrainte.
    expect(ecran()).toContain("const RETOUR_DANS_L_APP = 'yamba://versements'");
    expect(rappel()).toContain('const RETOUR_DANS_L_APP = "yamba://versements"');
  });

  it('le schéma est bien celui déclaré par l’application', () => {
    const app = JSON.parse(lire(MOBILE, 'app.json')) as { expo: { scheme: string } };
    expect('yamba://versements'.startsWith(`${app.expo.scheme}://`)).toBe(true);
  });

  it('la page de rappel laisse un chemin qui marche quand le rebond échoue', () => {
    /**
     * Dans Expo Go le schéma est `exp://` : `window.location.href = 'yamba://…'`
     * ne fait rien ET ne lève rien. Sans la navigation qui suit, le membre
     * resterait sur un écran de chargement perpétuel. *Un rebond qui échoue en
     * silence doit laisser derrière lui un chemin qui marche.*
     */
    const code = rappel();
    expect(code).toContain('const PAGE_DES_VERSEMENTS = "/dashboard/payouts"');
    expect(code).toContain('router.replace(PAGE_DES_VERSEMENTS)');
  });
});

describe('④ bis l’écran est ATTEIGNABLE — c’est tout l’objet du lot', () => {
  /**
   * **D199 — LA PORTE A CHANGÉ DE PAGE, et la garde la suit.**
   *
   * Elle vivait dans « Réglages » (`parametres.tsx`), en premier, par
   * l'arbitrage de D149 1B. Elle vit maintenant dans l'onglet « Suivi », sous
   * « Activité » : *« Réglages » est l'endroit où l'on CONFIGURE, « Suivi »
   * celui où l'on regarde ce qui se passe.*
   *
   * Ce que la garde protège n'a pas changé d'un mot — **l'écran doit être
   * atteignable**, et la rangée ne doit rien afficher à droite. Seule la page
   * qui la porte a changé.
   */
  const SUIVI = 'src/app/(tabs)/activity.tsx';

  it('le téléphone y mène depuis l’onglet Suivi', () => {
    const suivi = lire(MOBILE, SUIVI);
    expect(suivi).toContain("router.push('/versements')");
    // L'argent APRÈS les portes d'activité : c'est la troisième question de
    // l'écran, après « qu'est-ce qui m'attend » et « où sont mes affaires ».
    expect(suivi.indexOf("activity.doorsTitle")).toBeLessThan(
      suivi.indexOf("activity.financesTitle")
    );
  });

  it('elle a bien QUITTÉ la page des réglages', () => {
    // Deux portes vers le même écran, c'est deux endroits où chercher — et le
    // défaut que D149 avait corrigé en supprimant les pages en double.
    const parametres = lire(MOBILE, 'src/app/parametres.tsx');
    expect(parametres).not.toContain("router.push('/versements')");
    expect(parametres).not.toContain("router.push('/bilan')");
  });

  it('la rangée ne montre AUCUNE valeur à droite', () => {
    /**
     * L'écran ne fait aucun appel réseau pour l'argent : une valeur à droite
     * afficherait un état qu'il ne connaît pas. *Un contrôle qui affiche une
     * valeur qu'il n'applique pas est pire qu'un contrôle vide* — D100, mesuré
     * sur le curseur de poids.
     */
    const suivi = sansCommentaires(lire(MOBILE, SUIVI));
    const debut = suivi.indexOf("activity.financesTitle");
    expect(debut).toBeGreaterThan(-1);
    const bloc = suivi.slice(debut);
    expect(bloc.length).toBeGreaterThan(100);
    expect(bloc).toContain("libelle={tv('titre')}");
    expect(bloc).not.toContain('valeur=');
  });

  it('le site l’expose en nav ET dans son onglet mobile', () => {
    /**
     * **La seconde moitié de la correction.** `MOBILE_TAB_SECTIONS` est la nav
     * du site sous 1024 px : une section absente de cette table n'a aucun
     * onglet qui la contienne et redevient inatteignable — le défaut même que
     * ce lot répare, recommis une ligne plus bas.
     */
    const config = lire(WEB, 'src/app/[locale]/dashboard/dashboard.config.ts');
    expect(config).toContain('{ key: "payouts", icon: Landmark, labelKey: "payouts" }');
    expect(config).toContain('finances: ["finances", "payouts"]');
    expect(lire(WEB, 'src/components/dashboard/DashboardSectionRenderer.tsx')).toContain(
      'case "payouts":'
    );
  });

  it('et son libellé de nav existe dans les deux langues', () => {
    for (const langue of ['fr', 'en']) {
      const dico = JSON.parse(
        readFileSync(join(WEB, `messages/${langue}/dashboard.json`), 'utf8')
      ) as { sections: Record<string, string> };
      expect(dico.sections.payouts?.length ?? 0).toBeGreaterThan(3);
    }
  });

  it('le bandeau MORT de `components/carrier/` a disparu, le vivant est resté', () => {
    /**
     * `components/carrier/OnboardingBanner.tsx` portait
     * `href="/apps/user-ui/src/app/%5Blocale%5D/carrier/onboarding"` — un chemin
     * de FICHIER encodé en URL, qui n'a jamais pu mener nulle part. Il n'avait
     * **aucun importeur** : le bandeau réellement monté est l'homonyme de
     * `trips/list/MyTripsShared.tsx`. *Un fichier mort qui porte un défaut
     * spectaculaire attire les corrections et détourne de la cause réelle* —
     * c'est le temps que ce leurre a déjà coûté.
     */
    expect(() => lire(WEB, 'src/components/carrier/OnboardingBanner.tsx')).toThrow();
    expect(lire(WEB, 'src/components/trips/list/MyTripsShared.tsx')).toContain(
      'export function OnboardingBanner'
    );
    expect(lire(WEB, 'src/components/trips/list/MyTripsList.tsx')).toContain(
      'OnboardingBanner,'
    );
  });
});

describe('⑤ ce que la doc Stripe impose, et que le code respecte', () => {
  const ecran = () => lire(MOBILE, 'src/app/versements.tsx');

  it('le téléphone ouvre un navigateur SYSTÈME, jamais une WebView', () => {
    /**
     * Doc Stripe, vérifiée le 04/12/2026 : *« L'inscription hébergée par Stripe
     * n'est prise en charge que dans les navigateurs Web. Vous ne pouvez pas
     * l'utiliser dans des vues Web intégrées à des applications mobiles. »*
     * `openAuthSessionAsync` rend `ASWebAuthenticationSession` sur iOS et un
     * Custom Tab sur Android — ce que les exemples iOS/Android de Stripe
     * prescrivent eux-mêmes.
     */
    const code = sansCommentaires(ecran());
    expect(code).toContain('WebBrowser.openAuthSessionAsync');
    expect(code).not.toMatch(/\bWebView\b/);
    expect(code).not.toMatch(/react-native-webview/);
  });

  it('et il relit le statut APRÈS le navigateur, sans regarder l’issue', () => {
    /**
     * Deux phrases de la même doc : *« Aucun état n'est transmis avec cette
     * URL »*, et dans l'exemple Swift *« the user may have closed the
     * SFSafariViewController instance before a redirect occurred. Sync with
     * your backend to confirm the correct state. »*
     *
     * Donc aucun test sur `result.type` : la relecture est inconditionnelle.
     * C'est elle qui rend le parcours correct dans Expo Go, où le rebond ne
     * fonctionne pas du tout.
     */
    const code = ecran();
    const bloc = code.slice(
      code.indexOf('const ouvrirLeFormulaire'),
      code.indexOf('const ouvrirLeTableauDeBord')
    );
    expect(bloc.length).toBeGreaterThan(200);
    expect(bloc).toContain('await relire()');
    expect(bloc).not.toMatch(/\.type === ['"]success['"]/);
    expect(bloc).not.toMatch(/\.type === ['"]cancel['"]/);
  });

  it('les identifiants techniques de Stripe n’atteignent jamais l’écran', () => {
    // D83 : un code technique montré au membre est un défaut, et ces chaînes
    // peuvent changer sans préavis. Seul leur NOMBRE est affiché.
    for (const [racine, chemin] of [
      [MOBILE, 'src/app/versements.tsx'],
      [WEB, 'src/components/dashboard/sections/VersementsSection.tsx'],
    ] as const) {
      const code = sansCommentaires(lire(racine, chemin));
      expect(code).toContain('nombreDExigences');
      expect(code).not.toMatch(/dusMaintenant\.map|dusEnRetard\.map|erreurs\.map/);
      expect(code).not.toMatch(/individual\.verification/);
    }
  });

  it('un refus `SUDO_REQUIRED` fait AGIR les deux fronts, il ne s’affiche pas', () => {
    // D65 1A — l'IBAN vit chez Stripe : le lien vers le tableau de bord est un
    // geste sensible. Le front ouvre la porte, il ne traduit pas le code.
    expect(ecran()).toContain("erreur.code === 'SUDO_REQUIRED'");
    const site = lire(WEB, 'src/components/dashboard/sections/VersementsSection.tsx');
    expect(site).toContain('isSudoRequired(e)');
    expect(site).toContain('SudoGate');
  });

  it('la page de rappel REFABRIQUE un lien quand il a expiré', () => {
    /**
     * Doc Stripe : *« La refresh_url doit appeler une méthode sur votre serveur
     * pour créer un nouveau lien de compte avec les mêmes paramètres et
     * rediriger le compte connecté vers la nouvelle URL. »* La version
     * précédente affichait « configuration incomplète » et attendait un clic.
     */
    const code = lire(WEB, 'src/components/carrier/StripeCallbackPage.tsx');
    expect(code).toContain('refabriquerLeLien');
    expect(code).toContain('/carrier/onboarding/stripe');
    // La plateforme voyage avec le nouveau lien, sinon un rafraîchissement parti
    // du téléphone finirait dans un navigateur sans jamais y revenir.
    expect(code).toContain('plateforme: depuisLApp ? "app" : "web"');
  });

  it('et elle ne juge PLUS du succès sur deux booléens', () => {
    // Deux booléens pour cinq situations : un compte en vérification et un
    // compte à qui Stripe réclame une pièce recevaient le même écran.
    const code = sansCommentaires(lire(WEB, 'src/components/carrier/StripeCallbackPage.tsx'));
    expect(code).not.toContain('detailsSubmitted');
    expect(code).not.toContain('chargesEnabled');
  });
});

/**
 * ⑥ LE SEGMENT DU MILIEU (R41.14 ③ / D326)
 * =========================================
 * Yamba transfère vers le **solde Stripe** du Voyageur, pas vers sa banque : le
 * virement part ensuite selon le calendrier du compte, **que le produit
 * n'annonçait nulle part**. Ces fiches gardent les trois choses qui dérivent
 * dans ce dépôt — la liste recopiée, les clés CALCULÉES, et les deux copies du
 * module pur — plus **ce que la lecture refuse de deviner**.
 */
describe('⑥ le calendrier de versement ne peut pas dériver du contrat', () => {
  const CONTRAT = resolve(MOBILE, '../../packages/libs/api-contracts/src/auth/compte-de-paiement.ts');

  it('les quatre rythmes sont ceux du contrat, dans le même ordre', () => {
    // Lu au `readFileSync`, jamais importé : le contrat tire zod, que ni Metro
    // ni le programme TypeScript de l'application ne connaissent (A223, D93).
    const contrat = readFileSync(CONTRAT, 'utf8');
    const bloc = contrat.slice(contrat.indexOf('RYTHMES_DE_VERSEMENT'));
    const declares = bloc.slice(0, bloc.indexOf(']')).match(/"([A-Z_]+)"/g) ?? [];
    expect(declares.map((d) => d.replaceAll('"', ''))).toEqual([...RYTHMES_DE_VERSEMENT]);
  });

  it('les sept ancrages sont ceux du contrat, dans le même ordre', () => {
    const contrat = readFileSync(CONTRAT, 'utf8');
    const bloc = contrat.slice(contrat.indexOf('JOURS_DANCRAGE ='));
    const declares = bloc.slice(0, bloc.indexOf(']')).match(/"([a-z]+)"/g) ?? [];
    expect(declares.map((d) => d.replaceAll('"', ''))).toEqual([...JOURS_DANCRAGE]);
    expect(JOURS_DANCRAGE).toHaveLength(7);
  });

  it('les deux copies du front sont la MÊME, octet pour octet', () => {
    // Cinquième fichier pur dupliqué entre les deux fronts, après
    // `pricing-example`, `search-facets`, `parcel-weight` et `etat-de-versement`.
    expect(lire(MOBILE, 'src/lib/calendrier-de-versement.ts')).toBe(
      lire(WEB, 'src/lib/calendrier-de-versement.ts')
    );
  });

  it('et ce module reste SANS AUCUN import', () => {
    // Un seul import suffirait à le rendre inchargeable par ce harnais
    // (`testEnvironment: node`) et à faire entrer le contrat dans le bundle.
    expect(sansCommentaires(lire(MOBILE, 'src/lib/calendrier-de-versement.ts'))).not.toMatch(
      /^\s*import\s/m
    );
  });
});

describe('⑥ bis ce que la lecture refuse de deviner', () => {
  it('un rythme que ce front ne connaît pas ne dit RIEN', () => {
    // Le serveur en ajoutera un jour ; les applications déjà installées ne le
    // connaîtront pas. Même prudence que l'état inconnu de `etat-de-versement`.
    expect(lireLeCalendrier({ rythme: 'TRIMESTRIEL' })).toBeNull();
    expect(lireLeCalendrier(null)).toBeNull();
    expect(lireLeCalendrier(undefined)).toBeNull();
    expect(lireLeCalendrier('QUOTIDIEN')).toBeNull();
  });

  it('un rythme ancré sans son ancrage ne dit RIEN', () => {
    // *La phrase de ces deux rythmes EST leur ancrage.*
    expect(lireLeCalendrier({ rythme: 'HEBDOMADAIRE' })).toBeNull();
    expect(lireLeCalendrier({ rythme: 'HEBDOMADAIRE', jourDAncrage: 'lundi' })).toBeNull();
    expect(lireLeCalendrier({ rythme: 'MENSUEL' })).toBeNull();
    expect(lireLeCalendrier({ rythme: 'MENSUEL', quantiemeDAncrage: 32 })).toBeNull();
  });

  it('`MANUEL` avertit, et ne porte aucun battement', () => {
    // *Un état qui bloque de l'argent ne se range pas à côté de ceux qui le datent.*
    const lu = lireLeCalendrier({ rythme: 'MANUEL', joursDeBattement: 7 });
    expect(lu).toEqual({
      cle: 'calendrier.manuel',
      cleDuJour: null,
      quantieme: null,
      battement: null,
      avertissement: true,
    });
  });

  it('les trois autres rythmes n’avertissent jamais', () => {
    expect(lireLeCalendrier({ rythme: 'QUOTIDIEN' })?.avertissement).toBe(false);
    expect(
      lireLeCalendrier({ rythme: 'HEBDOMADAIRE', jourDAncrage: 'friday' })?.avertissement
    ).toBe(false);
    expect(
      lireLeCalendrier({ rythme: 'MENSUEL', quantiemeDAncrage: 5 })?.avertissement
    ).toBe(false);
  });

  it('un battement de zéro ne se dit pas', () => {
    // « avec 0 jour de battement » inquiéterait pour rien : zéro ne retient rien.
    expect(lireLeCalendrier({ rythme: 'QUOTIDIEN', joursDeBattement: 0 })?.battement).toBeNull();
    expect(lireLeCalendrier({ rythme: 'QUOTIDIEN', joursDeBattement: -3 })?.battement).toBeNull();
    expect(lireLeCalendrier({ rythme: 'QUOTIDIEN', joursDeBattement: 2.5 })?.battement).toBeNull();
    expect(lireLeCalendrier({ rythme: 'QUOTIDIEN', joursDeBattement: 7 })?.battement).toBe(7);
  });

  it('le jour hebdomadaire sort en CLÉ, jamais en mot', () => {
    // Un nom de jour écrit dans le module serait un dictionnaire de plus, en
    // français seulement.
    expect(lireLeCalendrier({ rythme: 'HEBDOMADAIRE', jourDAncrage: 'monday' })?.cleDuJour).toBe(
      'calendrier.jours.monday'
    );
    expect(sansCommentaires(lire(MOBILE, 'src/lib/calendrier-de-versement.ts'))).not.toMatch(
      /lundi|Monday/
    );
  });
});

describe('⑥ ter les clés CALCULÉES du calendrier existent dans les QUATRE dictionnaires', () => {
  const dictionnaires = [
    ['mobile/fr', join(MOBILE, 'messages/fr/versements.json')],
    ['mobile/en', join(MOBILE, 'messages/en/versements.json')],
    ['site/fr', join(WEB, 'messages/fr/versements.json')],
    ['site/en', join(WEB, 'messages/en/versements.json')],
  ] as const;

  /** Les quatre clés que `lireLeCalendrier` peut rendre, demandées à la RÈGLE. */
  const CLES_DE_RYTHME = [
    lireLeCalendrier({ rythme: 'QUOTIDIEN' })!.cle,
    lireLeCalendrier({ rythme: 'HEBDOMADAIRE', jourDAncrage: 'monday' })!.cle,
    lireLeCalendrier({ rythme: 'MENSUEL', quantiemeDAncrage: 1 })!.cle,
    lireLeCalendrier({ rythme: 'MANUEL' })!.cle,
  ];

  it.each(dictionnaires)('%s porte les quatre phrases, le titre et le battement', (_nom, chemin) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as {
      calendrier: Record<string, unknown>;
    };
    expect(CLES_DE_RYTHME).toHaveLength(4);
    for (const cle of CLES_DE_RYTHME) {
      const feuille = cle.split('.').slice(1);
      expect(typeof dico.calendrier[feuille[0]]).toBe('string');
      expect((dico.calendrier[feuille[0]] as string).length).toBeGreaterThan(20);
    }
    expect((dico.calendrier.titre as string)?.length ?? 0).toBeGreaterThan(10);
    expect(dico.calendrier.battement as string).toContain('{jours');
  });

  it.each(dictionnaires)('%s nomme les sept jours', (_nom, chemin) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as {
      calendrier: { jours: Record<string, string> };
    };
    expect(Object.keys(dico.calendrier.jours).sort()).toEqual([...JOURS_DANCRAGE].sort());
    for (const jour of JOURS_DANCRAGE) {
      expect(dico.calendrier.jours[jour].length).toBeGreaterThan(2);
    }
  });

  /**
   * **« le 1 de chaque mois » est faux en français.** Le quantième est un
   * ORDINAL : seul ICU sait que 1 donne « 1er » et 21 « 21 », et que l'anglais
   * fait « 1st / 2nd / 3rd / 4th ». Une interpolation nue aurait l'air juste
   * quatre fois sur cinq — *le pire taux d'erreur qui soit, celui qu'on ne
   * remarque pas.*
   */
  it.each(dictionnaires)('%s rend le quantième en ORDINAL, pas en nombre nu', (_nom, chemin) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as {
      calendrier: { mensuel: string };
    };
    expect(dico.calendrier.mensuel).toContain('selectordinal');
  });

  it('les deux écrans lisent le calendrier, et aucun ne le devine', () => {
    for (const [racine, chemin] of [
      [MOBILE, 'src/app/versements.tsx'],
      [WEB, 'src/components/dashboard/sections/VersementsSection.tsx'],
    ] as const) {
      const code = sansCommentaires(lire(racine, chemin));
      expect(code).toContain('lireLeCalendrier');
      // Aucun rythme en dur dans l'écran : la lecture décide, l'écran affiche.
      expect(code).not.toMatch(/'QUOTIDIEN'|"QUOTIDIEN"|'MANUEL'|"MANUEL"/);
      // Et il n'est lu que pour un compte ACTIF — un compte qui ne verse pas
      // n'a pas de calendrier à annoncer.
      expect(code).toMatch(/actif \? lireLeCalendrier/);
    }
  });
});
