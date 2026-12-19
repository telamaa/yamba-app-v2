/**
 * virements-integres.spec.ts — le RIB se change DANS Yamba, et le repli ne disparaît pas (R62 lot 2).
 * ====================================================================================================
 * Ce que cette fiche garde :
 *
 *   ① **l'usage demandé est exactement celui de la liste fermée du SERVEUR** — lu dans son source,
 *      jamais importé (D93 : un `import` par-dessus une frontière de projet est une dépendance de
 *      build, qui ferait construire auth-service avant les fiches du site) ;
 *   ② **l'apparence vient de la CHARTE**, pas de littéraux posés là, et respecte les bornes du SDK ;
 *   ③ **sans clé publiable, rien ne se monte** — *un geste qui ne peut pas aboutir ne s'affiche pas* ;
 *   ④ **le câblage** : le composant monte `ConnectPayouts`, l'écran appelle la route avec l'usage,
 *      et le repli hébergé **n'est pas retiré** ;
 *   ⑤ **les contre-essais**.
 *
 * ⚠️ **Frontière assumée** : ce harnais est `testEnvironment: node` et ne rend aucun composant
 * (A224). La RÈGLE est jouée ; le composant est gardé par sa **structure** — *vérifier qu'un appel
 * est écrit ne dit pas qu'il commande quoi que ce soit* (D283 ⑤), et la fiche le dit plutôt que de
 * laisser croire le contraire.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { MANGO } from "@/lib/charte-de-couleurs";
import { COMPOSANT_DES_VIREMENTS, USAGE_DU_RIB } from "@/lib/stripe/virements-integres";
import {
  LE_SECRET_SE_RENOUVELLE,
  apparenceDeConnect,
  peutMonterUnComposantConnect,
} from "@/lib/stripe/connect-integre";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SRC = resolve(__dirname, "../..");
const RACINE = resolve(__dirname, "../../../../..");
const lire = (chemin: string) => readFileSync(chemin, "utf-8");

const COMPOSANT = resolve(SRC, "components/dashboard/sections/VirementsIntegres.tsx");
/**
 * ⚠️ **R77.6 — L'ÉCRAN VISÉ A CHANGÉ, PARCE QUE LE PARCOURS A DÉMÉNAGÉ.**
 *
 * Le composant Connect intégré vivait sur « Finances » depuis R62 lot 2 ; il
 * vit désormais sur « Mes versements », l'écran **nommé** pour le compte de
 * versement. *Une fiche qui garde un parcours suit le parcours, elle ne garde
 * pas un fichier.*
 *
 * L'écran d'origine garde un **renvoi** et le **repli hébergé** : deux
 * assertions ci-dessous le vérifient, parce que *on ne retire une sortie que
 * lorsque la nouvelle a été VUE fonctionner* — et « Mes versements » n'a
 * jamais été ouvert.
 */
const ECRAN = resolve(SRC, "components/dashboard/sections/VersementsSection.tsx");
const ANCIEN_ECRAN = resolve(SRC, "components/dashboard/sections/FinancesSection.tsx");
const REGLE_SERVEUR = resolve(RACINE, "apps/auth-service/src/utils/session-de-compte.rules.ts");


describe("① l'usage est celui que le serveur accepte", () => {
  it("`rib` figure dans la liste fermée du serveur, lue chez lui", () => {
    const serveur = lire(REGLE_SERVEUR);
    const liste = /USAGES_DE_SESSION = \[([^\]]+)\]/.exec(serveur);
    expect(liste).not.toBeNull();
    const usages = [...(liste?.[1] ?? "").matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    // Un balayage qui ne trouve rien serait vert pour la pire des raisons.
    expect(usages.length).toBeGreaterThanOrEqual(2);
    expect(usages).toContain(USAGE_DU_RIB);
  });

  it("et c'est l'usage qui exige la fenêtre sudo côté serveur", () => {
    const serveur = lire(REGLE_SERVEUR);
    expect(serveur).toMatch(new RegExp(`return usage === "${USAGE_DU_RIB}"`));
  });

  it("le composant Connect monté est bien celui des virements", () => {
    expect(COMPOSANT_DES_VIREMENTS).toBe("payouts");
    // Et c'est le seul que la session `rib` ouvre, côté serveur.
    const serveur = sansCommentaires(lire(REGLE_SERVEUR));
    expect(serveur).toContain("payouts: {");
    expect(serveur).not.toContain("documents: {");
  });

  /** *Un secret qui se renouvelle renouvelle aussi sa condition* — écrit, pour que le second code e-mail ne surprenne pas. */
  it("le renouvellement du secret est NOMMÉ, pas découvert en recette", () => {
    expect(LE_SECRET_SE_RENOUVELLE).toBe(true);
    expect(lire(resolve(SRC, "lib/stripe/connect-integre.ts"))).toContain("fetchClientSecret");
  });
});

describe("② l'apparence vient de la charte, et respecte les bornes du SDK", () => {
  const bornePx = (valeur: string) => Number(/^(\d+)px$/.exec(valeur)?.[1] ?? Number.NaN);

  it.each([true, false])("sombre=%s : la couleur primaire est un jeton du mangue", (sombre) => {
    const v = apparenceDeConnect(sombre);
    expect([MANGO.repos, MANGO.surSombre]).toContain(v.colorPrimary);
    expect(v.buttonPrimaryColorBackground).toBe(MANGO.repos);
    expect(v.buttonPrimaryColorText).toBe(MANGO.encre);
  });

  it("les deux apparences DIFFÈRENT — sinon le sombre ne sert à rien", () => {
    expect(apparenceDeConnect(true)).not.toEqual(apparenceDeConnect(false));
    expect(apparenceDeConnect(true).colorBackground).not.toBe(apparenceDeConnect(false).colorBackground);
    expect(apparenceDeConnect(true).colorText).not.toBe(apparenceDeConnect(false).colorText);
  });

  /**
   * Les bornes sont celles de `node_modules/@stripe/connect-js/.../shared.d.ts` : `borderRadius`
   * au plus 24 px, `spacingUnit` entre 8 et 20 px. Une valeur hors bornes est **ignorée en
   * silence** par Stripe — *un réglage refusé sans bruit est pire qu'un réglage absent.*
   */
  it.each([true, false])("sombre=%s : rayon ≤ 24 px et pas d'unité d'espacement hors bornes", (sombre) => {
    const v = apparenceDeConnect(sombre);
    expect(bornePx(v.borderRadius)).toBeLessThanOrEqual(24);
    expect(bornePx(v.spacingUnit)).toBeGreaterThanOrEqual(8);
    expect(bornePx(v.spacingUnit)).toBeLessThanOrEqual(20);
  });

  it("le rayon est celui de la maison — le même que la tuile de photo", () => {
    expect(apparenceDeConnect(false).borderRadius).toBe("12px"); // rounded-xl
  });

  /** *Une source de vérité qu'on n'importe pas est un commentaire* (D110). */
  it("le module importe la charte au lieu de recopier le mangue", () => {
    const source = lire(resolve(SRC, "lib/stripe/connect-integre.ts"));
    expect(source).toContain('from "@/lib/charte-de-couleurs"');
    expect(sansCommentaires(source)).not.toContain("#FF9900");
  });
});

describe("③ sans clé publiable, rien ne se monte", () => {
  it.each([
    ["absente", undefined],
    ["nulle", null],
    ["vide", ""],
    ["des espaces", "   "],
  ])("%s : le composant ne se monte pas", (_cas, cle) => {
    expect(peutMonterUnComposantConnect(cle as string | null | undefined)).toBe(false);
  });

  it("une vraie clé le permet", () => {
    expect(peutMonterUnComposantConnect("pk_test_123")).toBe(true);
  });
});

describe("④ le câblage : monté, appelé, et le repli n'est pas retiré", () => {
  const composant = lire(COMPOSANT);
  const ecran = lire(ECRAN);

  it("le composant monte `ConnectPayouts` dans son fournisseur", () => {
    expect(composant).toContain("ConnectComponentsProvider");
    expect(composant).toContain("<ConnectPayouts />");
  });

  /**
   * ⚠️ **LE PIÈGE DES CROCHETS APRÈS UNE SORTIE ANTICIPÉE** (D83,
   * `hooks-avant-sortie.spec.ts` du mobile) : React compte les crochets, pas les intentions. La
   * condition « peut-on monter ? » est donc consultée DANS l'initialiseur, pas dans un `if` placé
   * au-dessus des crochets.
   */
  it("aucun `return` n'est écrit avant le dernier crochet", () => {
    const net = sansCommentaires(composant);
    const corps = net.slice(net.indexOf("export default function VirementsIntegres"));
    expect(corps.indexOf("useEffect(")).toBeLessThan(corps.indexOf("if (!instance) return null;"));
    expect(corps.indexOf("useState<StripeConnectInstance")).toBeLessThan(corps.indexOf("useEffect("));
  });

  it("l'écran demande le secret avec l'usage, et jamais une liste de composants", () => {
    const net = sansCommentaires(ecran);
    expect(net).toContain('"/carrier/account-session"');
    expect(net).toContain("usage: USAGE_DU_RIB");
    expect(net).not.toContain("components:");
  });

  /**
   * **LE REPLI N'EST PAS RETIRÉ, IL EST DÉPASSÉ.** Le lien vers le tableau de bord hébergé reste
   * la porte tant que le composant intégré ne s'est pas monté — et il redevient la porte s'il
   * échoue. *On ne retire une sortie que lorsque la nouvelle a été VUE fonctionner.*
   */
  it("le tableau de bord hébergé reste joignable", () => {
    const net = sansCommentaires(ecran);
    expect(net).toContain('"/carrier/stripe/dashboard-link"');
    // ⚠️ Mon premier jet écrivait ici `toContain("x" in {} ? "" : "stripeCta")` — un ternaire dont
    // la branche morte aurait rendu `toContain("")`, c'est-à-dire **toujours vrai**. *Une assertion
    // qui ne peut pas échouer n'est pas une assertion, c'est un faux témoin au milieu d'une garde.*
    // Les mots ont suivi : « Mes versements » a les siens (`compteBancaire.*`).
    expect(net).toContain("compteBancaire.ouvrirChezStripe");
    expect(net).toContain("compteBancaire.indisponible");
  });

  /**
   * ⛔ **R77.6 — L'ANCIEN ÉCRAN NE MONTE PLUS LE COMPOSANT, MAIS IL RENVOIE.**
   *
   * *Deux sessions Stripe et deux demandes de code dans une même visite, pour
   * un geste rare et sensible* : c'est ce qu'un double montage coûterait. Le
   * composant a donc **un seul domicile** — et « Finances » garde un renvoi et
   * sa sortie hébergée, parce qu'on ne ferme pas une porte avant d'avoir vu
   * l'autre s'ouvrir.
   */
  it("⛔ « Finances » ne monte plus le composant intégré", () => {
    const net = sansCommentaires(lire(ANCIEN_ECRAN));
    expect(net).not.toContain("VirementsIntegres");
    expect(net).not.toContain("USAGE_DU_RIB");
  });

  it("…mais il RENVOIE vers « Mes versements », et garde son repli", () => {
    const net = sansCommentaires(lire(ANCIEN_ECRAN));
    expect(net).toContain('href="/dashboard/payouts"');
    expect(net).toContain("wallet.ribAilleurs");
    // Le repli hébergé reste : *on ne retire une sortie que lorsque la nouvelle
    // a été VUE fonctionner.*
    expect(net).toContain("stripeCta");
  });

  it("le script de Connect est chargé À LA DEMANDE, pas pour l'Expéditeur", () => {
    // *Un Expéditeur n'a pas de RIB* : lui faire télécharger le script de Connect serait gratuit
    // pour lui et coûteux pour tout le monde.
    /**
     * ⚠️ **ON VISE LES DEUX FAITS, PAS LEUR MISE EN PAGE.** L'assertion
     * d'origine épinglait l'appel sur UNE ligne ; l'écran de « Mes versements »
     * l'écrit sur quatre, et elle a rougi sur un retour à la ligne. *Une garde
     * qui épingle une mise en forme rougit pour un formatage* — on demande donc
     * que le module soit chargé par `dynamic`, et que le rendu serveur soit
     * désactivé, sans dire comment c'est écrit.
     */
    const net = sansCommentaires(ecran).replace(/\s+/g, " ");
    expect(net).toMatch(/dynamic\(\s*\(\)\s*=>\s*import\("@\/components\/dashboard\/sections\/VirementsIntegres"\)/);
    expect(net).toContain("ssr: false");
  });

  /**
   * ⚠️ **LES LIBELLÉS ONT DÉMÉNAGÉ AVEC LE PARCOURS (R77.6).** `ribCta` et
   * `ribIndisponible` vivaient dans `finances` ; le geste est ailleurs, donc
   * les mots aussi — *une chaîne morte n'est pas inerte, elle épelle un mot
   * périmé à qui vient lire ce que le produit dit* (D190). `finances` garde en
   * échange les deux mots du renvoi.
   */
  it("les libellés du parcours vivent là où le parcours vit", () => {
    for (const locale of ["fr", "en"]) {
      const versements = JSON.parse(lire(resolve(SRC, "..", `messages/${locale}/versements.json`))) as {
        compteBancaire: Record<string, unknown>;
      };
      for (const cle of ["modifier", "ouvrirChezStripe", "indisponible"]) {
        expect(typeof versements.compteBancaire[cle]).toBe("string");
        expect((versements.compteBancaire[cle] as string).length).toBeGreaterThan(5);
        // Jamais l'identifiant technique sous les yeux du Voyageur (défaut D83).
        expect(versements.compteBancaire[cle]).not.toContain("_");
      }

      const finances = JSON.parse(lire(resolve(SRC, "..", `messages/${locale}/finances.json`))) as {
        wallet: Record<string, unknown>;
      };
      // Les mots du parcours ont quitté `finances`…
      for (const partie of ["ribCta", "ribIndisponible"]) {
        expect(finances.wallet[partie]).toBeUndefined();
      }
      // …et ceux du renvoi y sont arrivés.
      for (const cle of ["ribAilleurs", "ribAilleursLien"]) {
        expect(typeof finances.wallet[cle]).toBe("string");
      }
    }
  });

  /**
   * **LE CROCHET DU THÈME EST PARTAGÉ, PAS RECOPIÉ.** Il vivait en privé dans `StepPayment.tsx` ;
   * R62 lot 2 en avait besoin pour une SECONDE surface tierce. *Une seconde copie naît toujours le
   * jour où la première suffisait encore* (D110).
   */
  it("il n'existe qu'UNE détection du thème sur le site", () => {
    const hook = lire(resolve(SRC, "hooks/useIsDarkMode.ts"));
    expect(hook).toContain('classList.contains("dark")');
    const paiement = sansCommentaires(lire(resolve(SRC, "components/booking/steps/StepPayment.tsx")));
    expect(paiement).not.toContain('classList.contains("dark")');
    expect(paiement).toContain('from "@/hooks/useIsDarkMode"');
    expect(sansCommentaires(composant)).toContain('from "@/hooks/useIsDarkMode"');
  });
});

describe("⑤ les contre-essais : la fiche sait rougir", () => {
  it("une apparence identique en clair et en sombre serait prise", () => {
    const figee = { ...apparenceDeConnect(false) };
    expect(figee).toEqual(apparenceDeConnect(false));
    expect(figee).not.toEqual(apparenceDeConnect(true));
  });

  it("un rayon hors bornes serait pris", () => {
    const borne = (v: string) => Number(/^(\d+)px$/.exec(v)?.[1] ?? Number.NaN);
    expect(borne("32px")).toBeGreaterThan(24);
    expect(borne("12px")).toBeLessThanOrEqual(24);
  });

  it("un usage que le serveur ne connaît pas serait pris", () => {
    const serveur = lire(REGLE_SERVEUR);
    const usages = [...(/USAGES_DE_SESSION = \[([^\]]+)\]/.exec(serveur)?.[1] ?? "").matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    expect(usages).not.toContain("payouts");
    expect(usages).not.toContain("virements");
  });

  /** *Un découpage par `indexOf` doit prouver qu'il a trouvé son bloc.* */
  it("le découpage du composant isole vraiment son corps", () => {
    const net = sansCommentaires(lire(COMPOSANT));
    const corps = net.slice(net.indexOf("export default function VirementsIntegres"));
    expect(corps.length).toBeGreaterThan(300);
    expect(corps).not.toContain("type Props = {");
  });
});
