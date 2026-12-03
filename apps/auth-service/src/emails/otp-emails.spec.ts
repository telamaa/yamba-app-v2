/**
 * otp-emails.spec.ts — les cinq e-mails qui portent un code, pris ENSEMBLE (D160)
 * =================================================================================
 * **La liste des cinq n'est pas recopiée ici : elle est DÉRIVÉE de la table `parScope`
 * d'`auth.helper.ts`**, celle que D158 a rendue exhaustive pour qu'un scope ajouté sans son
 * e-mail ne compile plus. Un sixième parcours entrera donc dans ce balayage **tout seul**,
 * sans que personne ait à y penser — et si quelqu'un renomme la table, la fiche rougit au
 * lieu de balayer le vide.
 *
 * *Une liste recopiée est une liste qui divergera* : ce dépôt l'a payé 51 fois sur une
 * classe CSS (D110), quatre fois sur un bouton retour (D105), quatre fois sur une fonction
 * d'initiales (D88, A224 lots 3 et 4).
 *
 * ── CE QUE CES FICHES TIENNENT, ET POURQUOI AUCUNE N'EST COSMÉTIQUE ────────────────────
 * ① **Le code est en TÊTE de l'objet.** Un e-mail de code n'est pas lu, il est dépouillé :
 *    le geste entier consiste à recopier six chiffres. Les listes et les notifications
 *    tronquent la FIN — un code en queue est un code qu'il faut ouvrir pour lire.
 * ② **Le préheader ne répète pas l'objet.** La boîte offre deux lignes ; en gaspiller une à
 *    redire la première était le seul vrai coût de ces e-mails (mesuré : 7 sur 10).
 * ③ **Aucun compte à rebours.** « Ce code expire dans 10 minutes » est vrai à l'envoi et
 *    faux trois minutes plus tard, c'est-à-dire quand on le lit. *Un document statique ne
 *    peut pas tenir un compte à rebours.*
 * ④ **L'encadré d'avertissement ne dit qu'une chose** : « si ce n'était pas toi ». Un
 *    encadré qui porte un fait ET une alerte n'est lu comme ni l'un ni l'autre.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SUPPORTED_LOCALES } from "@packages/api-contracts";
import { renderTransactionalEmail } from "@packages/email";
import { AUTH_EMAILS, AUTH_EMAIL_KEYS, objetAvecCode, type AuthEmailDictionary } from "./auth-emails";

const OTP = "442143";
const PARAMS = { firstName: "Awa", otp: OTP, expiresInMinutes: 10 };

/**
 * Les clés d'e-mail que le moteur OTP peut envoyer, **lues dans `auth.helper.ts`**.
 *
 * La table y est écrite `scope: () => emails.<clé>(params)` : on en extrait les `<clé>`.
 * Si la forme change, `cles()` rend une liste trop courte — et la première fiche, qui
 * compte, devient rouge. *Un balayage qui ne balaye rien est vert pour la pire raison.*
 */
function clesDesEmailsOtp(): Array<keyof AuthEmailDictionary> {
  const source = readFileSync(join(__dirname, "../utils/auth.helper.ts"), "utf-8");
  const table = /const parScope: Record<OtpScope, \(\) => AuthEmail> = \{([\s\S]*?)\n  \};/.exec(source);
  if (!table) throw new Error("table `parScope` introuvable dans auth.helper.ts — la fiche ne sait plus quoi balayer");
  return [...table[1].matchAll(/emails\.([A-Za-z]+)\(/g)].map((m) => m[1] as keyof AuthEmailDictionary);
}

const CLES = clesDesEmailsOtp();
const CAS = SUPPORTED_LOCALES.flatMap((locale) => CLES.map((cle) => ({ locale, cle })));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rendre = (locale: (typeof SUPPORTED_LOCALES)[number], cle: keyof AuthEmailDictionary) => (AUTH_EMAILS[locale][cle] as (p: any) => ReturnType<AuthEmailDictionary["loginCode"]>)(PARAMS);

describe("la liste balayée vient de la table, et elle n'est pas vide", () => {
  it("les cinq parcours OTP sont dérivés d'`auth.helper.ts`", () => {
    expect(CLES).toEqual(expect.arrayContaining(["verifyEmail", "resetPassword", "sudoCode", "verifyNewEmail", "loginCode"]));
    expect(CLES).toHaveLength(5);
    // Chaque clé dérivée existe vraiment au dictionnaire : la fiche ne balaye pas un nom
    // inventé par une expression régulière trop permissive.
    for (const cle of CLES) expect(AUTH_EMAIL_KEYS).toContain(cle);
    expect(CAS).toHaveLength(10); // 5 parcours × 2 langues
  });
});

describe("① le code est en TÊTE de l'objet (D160 1A)", () => {
  it.each(CAS)("$locale · $cle", ({ locale, cle }) => {
    const { subject } = rendre(locale, cle);
    expect(subject.startsWith(OTP)).toBe(true);
    // …et une seule fois : un objet qui répète le code bégaie dans la liste.
    expect(subject.split(OTP)).toHaveLength(2);
  });

  it("l'assembleur est la SEULE façon de composer ces objets", () => {
    // Sans cela, un sixième e-mail écrirait « Ton code … 442143 » à la main, et le code
    // repartirait en fin d'objet sans que rien ne le dise.
    const source = readFileSync(join(__dirname, "auth-emails.ts"), "utf-8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    for (const cle of CLES) {
      const bloc = new RegExp(`\\n  ${cle}: \\(\\{[^}]*\\}\\) => \\(\\{\\n    subject: ([^\\n]+)`, "g");
      const trouves = [...code.matchAll(bloc)].map((m) => m[1]);
      expect(trouves.length).toBeGreaterThanOrEqual(2); // FR et EN
      for (const sujet of trouves) expect(sujet).toContain("objetAvecCode(otp,");
    }
  });

  it("l'assembleur met le code devant, séparé, sans rien inventer", () => {
    expect(objetAvecCode("123456", "ton code de connexion Yamba")).toBe("123456 — ton code de connexion Yamba");
  });
});

describe("② le préheader ne répète pas l'objet (D160 1F)", () => {
  it.each(CAS)("$locale · $cle", ({ locale, cle }) => {
    const { subject, content } = rendre(locale, cle);
    const sansCode = subject.replace(OTP, "").trim().replace(/^—\s*/, "");
    expect(content.preheader.toLowerCase()).not.toContain(sansCode.toLowerCase());
    expect(content.preheader.length).toBeGreaterThan(20); // il dit quelque chose
  });

  it("et il n'a plus besoin de porter le code, puisque l'objet le porte", () => {
    // Ce n'est pas une règle de confidentialité — le code reste visible dans l'aperçu via
    // l'objet (D160 0B) — c'est une règle d'économie : deux lignes, deux informations.
    for (const { locale, cle } of CAS) expect(rendre(locale, cle).content.preheader).not.toContain(OTP);
  });
});

describe("③ aucun compte à rebours : la durée est une PROPRIÉTÉ du code (D160 1C)", () => {
  const COMPTES_A_REBOURS = [/expire dans/i, /expires in/i, /dans \d+ minutes?/i, /in \d+ minutes?/i];

  it.each(CAS)("$locale · $cle", ({ locale, cle }) => {
    const { content } = rendre(locale, cle);
    const tout = [content.preheader, ...content.paragraphs, content.notice?.text ?? "", content.afterCode ?? "", ...(content.footnotes ?? [])].join(" ");
    for (const motif of COMPTES_A_REBOURS) expect(tout).not.toMatch(motif);
    // La durée est bien dite, et sous le code qu'elle qualifie.
    expect(content.afterCode).toBeDefined();
    expect(content.afterCode).toMatch(/10/);
    expect(content.afterCode).toMatch(/valable|valid/i);
  });

  it("aucune heure absolue : on ne connaît pas le fuseau du membre (D160 1D)", () => {
    // Mesuré : `User` ne porte aucun fuseau, et la langue n'en donne pas un (`fr` couvre la
    // France, le Congo, la Côte d'Ivoire, le Sénégal). *Localiser une heure sans fuseau,
    // ce n'est pas localiser, c'est deviner.*
    for (const { locale, cle } of CAS) {
      const c = rendre(locale, cle).content;
      const tout = [c.preheader, ...c.paragraphs, c.notice?.text ?? "", c.afterCode ?? ""].join(" ");
      expect(tout).not.toMatch(/\b\d{1,2}\s?[:h]\s?\d{2}\b/); // « 11:45 », « 11h45 »
      expect(tout).not.toMatch(/UTC|GMT|Europe\//);
    }
  });
});

describe("④ l'encadré ne dit qu'une chose : « si ce n'était pas toi » (D160 1E)", () => {
  it.each(CAS)("$locale · $cle", ({ locale, cle }) => {
    const texte = rendre(locale, cle).content.notice?.text ?? "";
    expect(texte).toMatch(/^(Si tu n|If you did not)/);
    // Une seule phrase utile : deux phrases, c'était un fait + une alerte, et on ne lisait
    // ni l'un ni l'autre. (La phrase peut porter un « : » explicatif, pas un second sujet.)
    expect(texte.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(1);
  });
});

describe("le gabarit rend bien la ligne sous le code (D160 1E)", () => {
  it("`afterCode` apparaît dans le HTML, après le code et avant l'encadré", () => {
    const { subject, content } = rendre("fr", "loginCode");
    const html = String(renderTransactionalEmail({ locale: "fr", subject, content }));
    const posCode = html.indexOf(OTP, html.indexOf("CODE DE CONNEXION") >= 0 ? html.indexOf("CODE DE CONNEXION") : 0);
    const posApres = html.indexOf("valable 10 minutes");
    const posEncadre = html.indexOf("Si tu n&#39;es pas à l&#39;origine") >= 0 ? html.indexOf("Si tu n&#39;es pas à l&#39;origine") : html.indexOf("Si tu n");
    expect(posApres).toBeGreaterThan(posCode);
    expect(posEncadre).toBeGreaterThan(posApres);
  });

  it("le code reste copiable d'un bloc : l'espacement est typographique, pas des espaces", () => {
    // `letter-spacing` écarte les chiffres À L'ŒIL ; le texte copié reste « 442143 ».
    // Des espaces réels donneraient « 4 4 2 1 4 3 » dans le champ de saisie.
    const { subject, content } = rendre("fr", "loginCode");
    const html = String(renderTransactionalEmail({ locale: "fr", subject, content }));
    expect(html).toContain(`>${OTP}<`);
    expect(html).toMatch(/letter-spacing:8px/);
  });
});
