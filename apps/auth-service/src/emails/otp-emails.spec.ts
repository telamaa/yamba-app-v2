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
import { AUTH_EMAILS, AUTH_EMAIL_KEYS, type AuthEmailDictionary } from "./auth-emails";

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

/**
 * **D266 — CE BLOC ÉPINGLAIT LE COMPORTEMENT QUE R19.1 INTERDIT.**
 *
 * Il s'intitulait « ① le code est en TÊTE de l'objet (D160 1A) » et exigeait
 * `subject.startsWith(OTP)`, plus l'emploi obligatoire d'un assembleur
 * `objetAvecCode(otp, suite)` rendant `${otp} — ${suite}`.
 *
 * C'était un choix délibéré de D160, **renversé par l'utilisateur le
 * 10/12/2026** : *un préheader s'affiche sur un écran verrouillé, donc un code
 * n'a rien à faire ni là ni dans l'objet.* Le risque n'est pas la boîte aux
 * lettres — c'est le téléphone posé sur une table : un code à usage unique
 * n'a alors plus besoin d'être REÇU, il suffit d'être VU.
 *
 * L'assembleur est **supprimé**, pas laissé sans appelant : une fonction sans
 * appelant est une porte que le prochain e-mail à code rouvrira.
 *
 * *Un écart ouvert ne s'écrit jamais comme le résultat attendu* (D126) — et
 * l'ancien attendu est écrit ici pour qu'on sache ce qui a changé, et pourquoi.
 */
describe("① aucun code dans l'objet, ni nulle part dans l'aperçu (R19.1, D266)", () => {
  it.each(CAS)("$locale · $cle — l'objet ne contient AUCUNE séquence de six chiffres", ({ locale, cle }) => {
    const { subject } = rendre(locale, cle);
    expect(subject).not.toContain(OTP);
    expect(subject).not.toMatch(/\d{6}/);
  });

  it.each(CAS)("$locale · $cle — le préheader non plus", ({ locale, cle }) => {
    const { content } = rendre(locale, cle);
    expect(content.preheader).not.toContain(OTP);
    expect(content.preheader).not.toMatch(/\d{6}/);
  });

  it("l'objet NOMME le genre du code au lieu d'en montrer la valeur", () => {
    // Sans cela, « Yamba » suffirait à passer les deux règles ci-dessus — et un
    // objet qui ne dit rien est un objet qu'on n'ouvre pas.
    for (const { locale, cle } of CAS) {
      const { subject } = rendre(locale, cle);
      expect(subject.length).toBeGreaterThan(12);
      expect(subject).toMatch(/[a-zà-ÿ]/i);
    }
  });

  it("l'assembleur qui mettait le code devant n'existe plus", () => {
    // Supprimé, pas neutralisé : le dépôt a déjà payé « quatre fonctions sans
    // appelant » (chore du 05/12). Une fonction qui survit à sa raison est une
    // porte que quelqu'un rouvrira de bonne foi.
    const source = readFileSync(join(__dirname, "auth-emails.ts"), "utf-8");
    expect(source).not.toContain("objetAvecCode");
  });

  it("et le CORPS garde tout ce qui comptait : la valeur, la durée, l'avertissement", () => {
    // *On déplace un affichage, on ne retouche pas une règle de sécurité.*
    for (const { locale, cle } of CAS) {
      const { content } = rendre(locale, cle);
      expect(content.code?.value).toBe(OTP);
      expect(String(content.afterCode ?? "")).toMatch(/\d+/);
      expect(content.notice?.text ?? "").not.toBe("");
    }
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
    // **La recherche part d'APRÈS le code, et c'est nécessaire depuis D266** : le
    // préheader — tout en tête du HTML, dans son bloc masqué — dit lui aussi la
    // durée de validité. Chercher depuis le début trouvait l'aperçu, pas la ligne
    // sous le code. *Une borne posée sur un motif non unique découpe la mauvaise
    // région.*
    const posApres = html.indexOf("valable 10 minutes", posCode);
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
