/**
 * place-du-code.spec.ts — la PLACE du code de connexion sur le site (D161)
 * ==========================================================================
 * Le pendant web d'`integration-code-connexion.spec.ts` du téléphone. Ce qui est gardé
 * n'est pas un comportement, c'est une **décision de place** — et une décision de place se
 * défait en trois semaines si rien ne la tient : quelqu'un « améliorera » le parcours en
 * faisant du code le chemin par défaut, en toute bonne foi, parce que c'est le plus récent.
 *
 * ① **Le défaut reste le mot de passe** : trois secondes avec un gestionnaire, une
 *    trentaine pour un code (sortir, ouvrir sa boîte, lire, revenir, saisir six chiffres).
 *    Il est la SOUMISSION du formulaire, donc la touche « Entrée » le déclenche.
 * ② **Le code est l'alternative immédiate**, dans le même formulaire que le champ.
 * ③ **La fenêtre de confirmation a disparu** : elle menait au même écran que le bouton
 *    nommé deux lignes plus bas. Le garde-fou qu'elle portait (une faute de frappe = un
 *    code qui ne vient jamais, en silence) a déménagé à l'écran de SAISIE du code —
 *    *on vérifie pendant l'attente au lieu d'avant l'envoi.*
 * ④ **Les deux portes VALIDENT au geste** au lieu d'être grisées : message sous le champ
 *    et focus dedans. *Un bouton éteint ne dit pas pourquoi ; un message dit.*
 * ⑤ **Les deux fronts se tiennent** : même ordre, mêmes conditions.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const lire = (chemin: string) => readFileSync(resolve(__dirname, chemin), "utf8");
const form = lire("../../components/auth/forms/LoginForm.tsx");
const mobile = lire("../../../../mobile/src/app/(auth)/login.tsx");
/** La source SANS ses commentaires : ils citent tous « code » et « mot de passe ». */
const sansProse = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const code = sansProse(form);

describe("① le défaut reste le mot de passe (D161 0B)", () => {
  it("le dépouillement a eu lieu — sinon la fiche est verte pour la pire raison", () => {
    expect(code).toContain("export default function LoginForm");
    expect(code).not.toContain("le chemin le plus court"); // une phrase de commentaire
  });

  it("la soumission de l’étape 1 mène DROIT au mot de passe", () => {
    /**
     * Elle ouvrait une fenêtre de confirmation, qui menait ensuite ici — la même
     * destination que le bouton « Continuer avec e-mail et mot de passe » posé juste en
     * dessous, lui sans fenêtre. *Un parcours qui propose deux fois la même porte fait
     * douter de la différence entre les deux.*
     */
    expect(code).toMatch(/const onContinue[\s\S]{0,600}goToPassword\(true\)/);
    expect(code).not.toContain("setConfirming");
  });

  it("la porte principale est la SOUMISSION du formulaire", () => {
    /**
     * Deux raisons, et aucune n'est esthétique : « Entrée » dans le champ doit déclencher
     * le chemin majoritaire, et **un gestionnaire de mots de passe lit un formulaire**,
     * pas une collection de boutons.
     */
    expect(code).toMatch(/<form onSubmit=\{onContinue\}/);
    expect(code).toMatch(/<button type="submit"[\s\S]{0,200}t\("methodPassword"\)/);
  });

  it("« Continuer » tout court n’existe plus, ni sa clé", () => {
    expect(code).not.toContain('t("continue")');
    expect(code).not.toContain('t("confirmBody")');
    for (const locale of ["fr", "en"]) {
      const dico = JSON.parse(lire(`../../../messages/${locale}/auth.json`)) as {
        login: Record<string, unknown>;
      };
      expect(Object.keys(dico.login)).not.toContain("continue");
      expect(Object.keys(dico.login)).not.toContain("confirmBody");
    }
  });
});

describe("② le code est dans le MÊME formulaire que le champ, et il valide au geste", () => {
  it("le bouton appelle la demande directement", () => {
    expect(code).toMatch(/onClick=\{\(\) => void onDemanderUnCode\(\)\}/);
  });

  it("il vient APRÈS le mot de passe : la mesure décide, pas la nouveauté", () => {
    const posMdp = code.indexOf('t("methodPassword")');
    const posCode = code.indexOf('t("codeEntry")');
    expect(posMdp).toBeGreaterThan(0);
    expect(posCode).toBeGreaterThan(posMdp);
  });

  it("la clé d’accès et le social sont SOUS le séparateur « ou »", () => {
    /**
     * La clé d'accès n'a pas besoin de l'adresse saisie — elle descend donc avec Google
     * et Facebook, sous le « ou » qui dit l'exclusivité. *Les coller au champ ferait
     * croire que l'adresse leur est nécessaire.* D155 garde son rang : la clé reste la
     * première des alternatives.
     */
    const posCode = code.indexOf('t("codeEntry")');
    const posOu = code.indexOf('{tc("or")}');
    const posCle = code.indexOf('t("methodPasskey")');
    const posGoogle = code.indexOf("<GoogleSignInButton");
    expect(posOu).toBeGreaterThan(posCode);
    expect(posCle).toBeGreaterThan(posOu);
    expect(posGoogle).toBeGreaterThan(posCle);
  });

  it("aucune des deux portes e-mail n’est GRISÉE : elles parlent et rendent le focus", () => {
    expect(code).not.toMatch(/disabled=\{!emailValid/);
    // Le refus pose le message ET le focus — un message sans focus laisse chercher.
    expect(code).toMatch(/errors\.MISSING_EMAIL[\s\S]{0,160}emailFieldRef\.current\?\.focus\(\)/);
  });
});

describe("⑤ les deux fronts se tiennent", () => {
  const codeMobile = sansProse(mobile);

  it("le mot de passe précède le code des DEUX côtés", () => {
    /**
     * **Cette fiche affirmait l'inverse, et elle avait raison de le faire.** Tant que
     * « Continuer » existait, le code était la *première alternative* offerte sous lui
     * (D161 1A). Les deux portes étant désormais nommées côte à côte, l'ordre devient une
     * HIÉRARCHIE — et la mesure de D161 0B la décide : trois secondes contre une
     * trentaine. *Un ordre entre deux choix dit lequel on recommande ; un ordre sous un
     * troisième ne disait que « et sinon ».*
     */
    const avant = (src: string, a: string, b: string) => {
      const ia = src.indexOf(a);
      const ib = src.indexOf(b);
      expect(ia).toBeGreaterThan(0);
      expect(ib).toBeGreaterThan(0);
      return ia < ib;
    };
    expect(avant(code, 't("methodPassword")', 't("codeEntry")')).toBe(true);
    expect(avant(codeMobile, "t('login.methodPassword')", "t('loginCode.entry')")).toBe(true);
  });

  it("aucun des deux ne passe plus par une confirmation d’adresse", () => {
    for (const src of [code, codeMobile]) {
      expect(src).not.toContain("setConfirming");
      expect(src).not.toContain("confirmYes");
    }
    // Le geste d'envoi est branché DIRECTEMENT sur le bouton, des deux côtés.
    expect(code).toMatch(/onClick=\{\(\) => void onDemanderUnCode\(\)\}/);
    expect(codeMobile).toMatch(/onPressAction=\{codePending \? undefined : \(\) => void demanderUnCode\(\)\}/);
  });

  it("et les deux valident l’adresse AU GESTE, avec un message et le focus", () => {
    /**
     * La propriété qui remplace le `disabled` des deux côtés. Elle est vérifiée sur le
     * FOND (un message, un focus) et non sur la graphie : les deux fronts n'ont ni la
     * même API de focus ni les mêmes clés d'erreur.
     */
    expect(code).toMatch(/emailFieldRef\.current\?\.focus\(\)/);
    expect(codeMobile).toMatch(/emailRef\.current\?\.focus\(\)/);
    for (const src of [code, codeMobile]) {
      expect(src).not.toMatch(/disabled=\{!emailValid/);
    }
  });
});
