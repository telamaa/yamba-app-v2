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
 * ② **Le code est la première alternative**, après la clé d'accès là où elle existe
 *    (D155 — le chemin le plus court en premier).
 * ③ **Il passe par la MÊME confirmation d'adresse**, celle qui avait été écrite pour lui
 *    (D96 2A : « une faute de frappe = un code qui ne vient jamais, en silence »).
 * ④ **Les deux fronts se tiennent** : même ordre, mêmes conditions.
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

  it("la soumission de l’étape 1 ouvre la confirmation avec l’intention « mot de passe »", () => {
    expect(code).toMatch(/setConfirming\("password"\)/);
  });

  it("et la confirmation confirmée mène au mot de passe, pas au code", () => {
    const corps = /const goToPassword = \(locked: boolean\) => \{[\s\S]*?\n  \};/.exec(code)?.[0] ?? "";
    expect(corps).toContain('setStep("password")');
    expect(corps).not.toContain('setStep("code")');
  });
});

describe("② le code est la première alternative, ③ derrière la même confirmation", () => {
  it("le bouton ouvre la confirmation, il n’envoie pas directement", () => {
    expect(code).toMatch(/onClick=\{\(\) => setConfirming\("code"\)\}/);
  });

  it("la fenêtre de confirmation sert les DEUX destinations", () => {
    expect(code).toMatch(/confirming === "code"[\s\S]{0,160}onDemanderUnCode\(\)/);
  });

  it("il vient AVANT le mot de passe dans la liste des méthodes", () => {
    const posCode = code.indexOf('t("codeEntry")');
    const posMdp = code.indexOf('t("methodPassword")');
    expect(posCode).toBeGreaterThan(0);
    expect(posMdp).toBeGreaterThan(0);
    expect(posCode).toBeLessThan(posMdp);
  });

  it("…et APRÈS la clé d’accès, qui reste le chemin le plus court là où elle existe (D155)", () => {
    const posClef = code.indexOf('t("methodPasskey")');
    expect(posClef).toBeGreaterThan(0);
    expect(posClef).toBeLessThan(code.indexOf('t("codeEntry")'));
  });

  it("il est DÉSACTIVÉ tant que l’adresse n’est pas valide", () => {
    // Un bouton qui ne peut mener qu'à un message d'erreur est un bouton qui ment (D100).
    expect(code).toMatch(/disabled=\{!emailValid \|\| codePending\}/);
  });
});

describe("④ les deux fronts se tiennent", () => {
  const codeMobile = sansProse(mobile);

  it("le code précède le mot de passe des DEUX côtés", () => {
    const avant = (src: string, a: string, b: string) => {
      const ia = src.indexOf(a);
      const ib = src.indexOf(b);
      expect(ia).toBeGreaterThan(0);
      expect(ib).toBeGreaterThan(0);
      return ia < ib;
    };
    expect(avant(code, 't("codeEntry")', 't("methodPassword")')).toBe(true);
    expect(avant(codeMobile, "t('loginCode.entry')", "t('login.methodPassword')")).toBe(true);
  });

  it("et les deux passent par leur confirmation d’adresse avant d’envoyer quoi que ce soit", () => {
    expect(code).toMatch(/setConfirming\("code"\)/);
    expect(codeMobile).toMatch(/setConfirming\('code'\)/);
    // Le geste d'envoi n'est JAMAIS branché directement sur le bouton : la confirmation
    // est le seul chemin. C'est elle qui attrape la faute de frappe.
    expect(code).not.toMatch(/onClick=\{\(\) => void onDemanderUnCode\(\)\}/);
    expect(codeMobile).not.toMatch(/onPressAction=\{\(\) => void demanderUnCode\(\)\}/);
  });
});
