/**
 * activation-integree.spec.ts — l'activation Stripe DANS Yamba (R62 lot 5).
 * ==========================================================================
 * Ce que cette fiche garde :
 *
 *   ① **l'usage et le composant** sont ceux que le SERVEUR accepte — lus dans son source
 *      (`readFileSync`, jamais un `import` : D93) ;
 *   ② **l'inscription est PROGRESSIVE**, et c'est tout l'objet du § 1D de D341 ;
 *   ③ **cet usage n'exige PAS sudo**, et la décision est côté serveur ;
 *   ④ **le câblage** : le composant monte `ConnectAccountOnboarding`, l'écran crée le compte AVANT
 *      la session, et le parcours hébergé reste joignable ;
 *   ⑤ **les contre-essais**.
 *
 * ⚠️ **Frontière assumée** : harnais `node`, aucun rendu (A224). La RÈGLE est jouée ; le composant
 * est gardé par sa **structure** — *vérifier qu'un appel est écrit ne dit pas qu'il commande quoi
 * que ce soit* (D283 ⑤), et la fiche le dit plutôt que de laisser croire le contraire.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  COLLECTE_PROGRESSIVE,
  COMPOSANT_DE_L_ACTIVATION,
  USAGE_DE_L_ACTIVATION,
} from "@/lib/stripe/activation-integree";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SRC = resolve(__dirname, "../..");
const RACINE = resolve(__dirname, "../../../../..");
const lire = (chemin: string) => readFileSync(chemin, "utf-8");

const COMPOSANT = resolve(SRC, "components/carrier/ActivationIntegree.tsx");
const ECRAN = resolve(SRC, "components/carrier/CarrierOnboardingWizard.tsx");
const REGLE_SERVEUR = resolve(RACINE, "apps/auth-service/src/utils/session-de-compte.rules.ts");


describe("① l'usage est celui que le serveur accepte", () => {
  const serveur = lire(REGLE_SERVEUR);

  it("`activation` figure dans la liste fermée du serveur, lue chez lui", () => {
    const liste = /USAGES_DE_SESSION = \[([^\]]+)\]/.exec(serveur);
    expect(liste).not.toBeNull();
    const usages = [...(liste?.[1] ?? "").matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    expect(usages.length).toBeGreaterThanOrEqual(2);
    expect(usages).toContain(USAGE_DE_L_ACTIVATION);
  });

  it("le composant monté est celui de l'inscription, et le serveur n'ouvre que lui", () => {
    expect(COMPOSANT_DE_L_ACTIVATION).toBe("account_onboarding");
    const net = sansCommentaires(serveur);
    expect(net).toContain("account_onboarding: {");
    // La session `activation` n'ouvre pas les virements — *une autorisation se garde par ce qu'elle exclut.*
    const branche = net.slice(net.indexOf("return {\n    account_onboarding"));
    expect(branche).not.toContain("payouts");
  });
});

describe("② l'inscription est PROGRESSIVE — le § 1D de D341", () => {
  /**
   * *Le réglage existait, il n'était pas choisi.* La doc distingue l'inscription **en amont**
   * (`eventually_due`) de l'inscription **progressive** (`currently_due` seulement) ; le brief
   * demandait la progressive.
   */
  it("on ne demande que ce qui est dû MAINTENANT", () => {
    expect(COLLECTE_PROGRESSIVE.fields).toBe("currently_due");
    expect(COLLECTE_PROGRESSIVE.fields).not.toBe("eventually_due");
  });

  /** *Demander aujourd'hui un justificatif utile dans six mois est le plus court chemin vers un abandon.* */
  it("les exigences À VENIR ne s'affichent pas", () => {
    expect(COLLECTE_PROGRESSIVE.futureRequirements).toBe("omit");
  });

  it("le composant les passe bien au composant Stripe", () => {
    expect(sansCommentaires(lire(COMPOSANT))).toContain("collectionOptions={{ ...COLLECTE_PROGRESSIVE }}");
  });

  /**
   * ⚠️ **ET LE CHOIX A UN COÛT QU'IL FAUT SAVOIR PAYER** : Stripe redemandera des pièces plus tard,
   * par `account.updated` → `currently_due`. *On ne choisit pas la collecte progressive sans
   * vérifier qu'on sait écouter la suite* — le dépôt distingue les deux listes depuis R41.15 / D322.
   */
  it("le dépôt sait déjà lire `currently_due` à l'arrivée", () => {
    const etat = lire(resolve(RACINE, "packages/libs/api-contracts/src/admin/platform-settings.schema.ts"));
    const contrat = lire(resolve(RACINE, "packages/libs/api-contracts/src/index.ts"));
    expect(`${etat}${contrat}`.length).toBeGreaterThan(100); // les chemins existent
    const carrier = lire(resolve(RACINE, "apps/auth-service/src/controller/carrier.controller.ts"));
    expect(carrier).toContain("currently_due");
    expect(carrier).toContain("eventually_due");
  });
});

describe("③ cet usage n'exige PAS la fenêtre sudo, et c'est le serveur qui le dit", () => {
  it("la décision vit côté serveur, pas dans ce module", () => {
    const serveur = lire(REGLE_SERVEUR);
    expect(serveur).toMatch(/return usage === "rib"/);
    // *Un client ne décide pas de ses propres gardes.*
    const module = sansCommentaires(lire(resolve(SRC, "lib/stripe/activation-integree.ts")));
    expect(module).not.toContain("sudo");
    expect(module).not.toContain("requireSudo");
  });
});

describe("④ le câblage : monté, et le compte créé AVANT la session", () => {
  const composant = lire(COMPOSANT);
  const ecran = lire(ECRAN);

  it("le composant monte `ConnectAccountOnboarding` dans son fournisseur", () => {
    expect(composant).toContain("ConnectComponentsProvider");
    expect(composant).toContain("<ConnectAccountOnboarding");
  });

  it("il rend la sortie du composant à l'appelant (`onExit`)", () => {
    expect(composant).toContain("onExit={onExitAction}");
  });

  /**
   * ⚠️ **LE COMPTE STRIPE DOIT EXISTER AVANT LA SESSION.** `POST /carrier/account-session` répond
   * **409 `STRIPE_ACCOUNT_MISSING`** tant qu'aucun compte n'est créé, et c'est
   * `POST /carrier/onboarding/stripe` qui le crée **au premier appel**. *Un lot qui remplace une
   * redirection ne remplace pas ce que la redirection CRÉAIT en chemin.*
   */
  it("l'écran crée le compte, PUIS demande la session", () => {
    const net = sansCommentaires(ecran);
    const bloc = net.slice(net.indexOf("const ouvrirLActivation"));
    const fin = bloc.indexOf("const handleStripeConnect");
    const corps = bloc.slice(0, fin > 0 ? fin : undefined);
    expect(corps.length).toBeGreaterThan(200);
    expect(corps.indexOf('"/carrier/onboarding/stripe"')).toBeGreaterThan(0);
    expect(corps.indexOf('"/carrier/onboarding/stripe"')).toBeLessThan(corps.indexOf("demanderLeSecret()"));
  });

  it("l'écran demande le secret avec l'usage, jamais une liste de composants", () => {
    const net = sansCommentaires(ecran);
    expect(net).toContain('"/carrier/account-session"');
    expect(net).toContain("usage: USAGE_DE_L_ACTIVATION");
    expect(net).not.toContain("components:");
  });

  /** *On ne retire une sortie que lorsque la nouvelle a été VUE fonctionner.* */
  it("le parcours HÉBERGÉ reste joignable", () => {
    const net = sansCommentaires(ecran);
    expect(net).toContain('"/carrier/onboarding/stripe"');
    expect(net).toContain("stripeConnect");
    expect(net).toContain("stripeEmbeddedUnavailable");
  });

  /**
   * **UN SEUL BOUTON À LA FOIS** — la même règle qu'au lot 2. *Deux portes vers le même geste,
   * affichées ensemble, obligent le Voyageur à choisir sans savoir sur quoi.*
   */
  it("les deux boutons sont exclusifs, et l'un des deux est toujours là", () => {
    const net = sansCommentaires(ecran);
    expect(net).toContain("!echecDeLActivation ? (");
    expect(net).toContain("peutMonterUnComposantConnect(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)");
  });

  it("le script de Connect est chargé À LA DEMANDE", () => {
    expect(ecran).toContain('dynamic(() => import("@/components/carrier/ActivationIntegree")');
    expect(ecran).toContain("ssr: false");
  });

  /** *Seul le serveur sait si le compte est actif* — on relit, on ne DÉDUIT pas. */
  it("la sortie du composant fait RELIRE l'état, elle ne le déduit pas", () => {
    const net = sansCommentaires(ecran);
    const bloc = net.slice(net.indexOf("onExitAction={"));
    expect(bloc.slice(0, 400)).toContain('invalidateQueries({ queryKey: ["user"] })');
  });

  it("les trois libellés neufs existent dans les DEUX langues", () => {
    /**
     * ⚠️ **R68 — cette fiche lisait le COMPOSANT, et elle a eu raison de rougir.**
     * Les trois libellés vivaient en `isFr ? … : …` dans `buildCopy` ; ils sont
     * désormais des clés de `messages/{fr,en}/carrier.json`. *Un renommage se
     * termine dans les fichiers qui nomment le chemin* (D149).
     *
     * Et la fiche y GAGNE : elle lisait une ligne de source et devinait les deux
     * langues par un `match` de guillemets — elle lit maintenant les deux
     * dictionnaires, c'est-à-dire **ce que le lecteur recevra**.
     */
    const dico = (langue: string) =>
      JSON.parse(
        readFileSync(resolve(__dirname, `../../../messages/${langue}/carrier.json`), "utf8")
      ).onboarding as Record<string, string>;
    const fr = dico("fr");
    const en = dico("en");
    for (const cle of ["stripeEmbeddedCta", "stripeEmbeddedOpening", "stripeEmbeddedUnavailable"]) {
      expect([cle, typeof fr[cle]]).toEqual([cle, "string"]);
      expect([cle, typeof en[cle]]).toEqual([cle, "string"]);
      // Les deux langues, et elles diffèrent — *un libellé recopié n'est pas une traduction.*
      expect([cle, fr[cle]]).not.toEqual([cle, en[cle]]);
      expect([cle, fr[cle]]).not.toEqual([cle, expect.stringContaining("_")]);
    }
    // Et l'écran les lit bien par leur clé, plutôt que de les réécrire.
    for (const cle of ["stripeEmbeddedCta", "stripeEmbeddedOpening", "stripeEmbeddedUnavailable"]) {
      expect(sansCommentaires(lire(ECRAN))).toContain(`t("${cle}")`);
    }
  });

  /**
   * ➖ **R68 — LA FICHE « LA DETTE EST ÉCRITE » A ÉTÉ SUPPRIMÉE, PAS RECONDUITE.**
   *
   * Elle exigeait que l'écran contienne la chaîne « DETTE NOMMÉE », et elle est
   * partie au rouge le jour où la dette a été payée. *Une fiche qui rougit pour
   * une BONNE nouvelle garde un état, pas une règle* (R55.1 ⑤) — et une dette
   * soldée dont la mention reste exigée est pire qu'une dette tue : elle
   * empêche de la solder.
   *
   * Ce qui la remplace n'est pas une autre fiche : c'est le fait que l'écran lit
   * désormais `t("…")`, ce que la fiche ci-dessus vérifie.
   */
});

describe("⑤ les contre-essais : la fiche sait rougir", () => {
  it("une collecte EN AMONT serait prise", () => {
    const enAmont = { fields: "eventually_due", futureRequirements: "include" } as const;
    expect(enAmont.fields).not.toBe(COLLECTE_PROGRESSIVE.fields);
    expect(enAmont.futureRequirements).not.toBe(COLLECTE_PROGRESSIVE.futureRequirements);
  });

  it("un usage que le serveur ne connaît pas serait pris", () => {
    const usages = [...(/USAGES_DE_SESSION = \[([^\]]+)\]/.exec(lire(REGLE_SERVEUR))?.[1] ?? "").matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    expect(usages).not.toContain("account_onboarding");
    expect(usages).not.toContain("onboarding");
  });

  it("le découpage de `ouvrirLActivation` isole vraiment son corps", () => {
    const net = sansCommentaires(lire(ECRAN));
    const bloc = net.slice(net.indexOf("const ouvrirLActivation"));
    const corps = bloc.slice(0, bloc.indexOf("const handleStripeConnect"));
    expect(corps.length).toBeGreaterThan(200);
    expect(corps).not.toContain("handleSkipStripe");
  });
});
