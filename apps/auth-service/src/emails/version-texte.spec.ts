/**
 * version-texte.spec.ts — chaque e-mail a une version texte, et elle est PROPRE (R19.8, D267)
 * ================================================================================
 * **AUCUN E-MAIL DE YAMBA N'AVAIT DE PARTIE `text/plain`.** `OutgoingEmail`
 * déclarait `subject` et `html`, rien d'autre — les trois fournisseurs
 * envoyaient des messages HTML seuls.
 *
 * Un message sans partie texte oblige **chaque client** à s'en fabriquer une,
 * pour la liste de messages, la recherche, et surtout **l'aperçu de
 * notification**. Ces dérivations sont crues et varient d'un client à l'autre :
 * c'est l'explication la plus solide pour « des balises en clair dans
 * **certains** e-mails ».
 *
 * ── CE QUE CETTE FICHE GARDE ────────────────────────────────────────────────
 * ① que le texte existe, pour **tous** les e-mails et **toutes** les langues ;
 * ② qu'il ne contienne **aucune balise** ni entité de balise ;
 * ③ qu'il ne perde pas ce qui compte — le code, la durée, l'adresse du bouton ;
 * ④ qu'une **donnée hostile d'un membre** reste inoffensive des deux côtés.
 *
 * Le quatrième est le plus important : *un correctif de rendu qui ouvre une
 * injection est une régression, pas un progrès* (R19.4).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { SUPPORTED_LOCALES } from "@packages/api-contracts";
import { renderTransactionalEmail, texteDepuisContenu, texteDepuisHtml } from "@packages/email";

import { AUTH_EMAILS, AUTH_EMAIL_KEYS } from "./auth-emails";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(chemin, "utf-8");

const OTP = "428913";
const PARAMS = {
  otp: OTP, expiresInMinutes: 10, firstName: "Marven", lastName: "Mabiala",
  email: "test@example.invalid", supportEmail: "support@example.invalid",
  url: "https://yamba.app/x", ctaUrl: "https://yamba.app/x", step: "submitted",
  seconds: 900, device: "iPhone", ip: "203.0.113.7", when: "maintenant",
  reason: "motif", amount: "12 €", city: "Paris", isRegister: true,
  // Les noms EXACTS que les entrées déstructurent. Le bloc ⓪ ci-dessous les
  // confronte à la source : sans lui, un paramètre oublié rendrait « undefined »
  // dans le texte et la fiche le signalerait comme un DÉFAUT DU PRODUIT.
  newEmailMasked: "m***n@example.invalid", scope: "login", attemptCount: 3,
  lockSeconds: 900, name: "Marven", stripeReady: true, appUrl: "https://yamba.app",
  whenText: "aujourd'hui à 14:02", location: "Paris, France",
  manageUrl: "https://yamba.app/settings", route: "Paris → Abidjan",
  changedAt: "le 10/12/2026 à 22:14", userAgent: "Safari sur iPhone",
  securityUrl: "https://yamba.app/settings/security",
  loginUrl: "https://yamba.app/login", currentStep: "identity",
} as const;

type Rendu = { subject: string; content: Parameters<typeof texteDepuisContenu>[0] };

function tous(params: Record<string, unknown> = PARAMS): Array<{ locale: string; cle: string; mail: Rendu }> {
  const out: Array<{ locale: string; cle: string; mail: Rendu }> = [];
  for (const locale of SUPPORTED_LOCALES) {
    for (const cle of AUTH_EMAIL_KEYS) {
      const f = (AUTH_EMAILS[locale] as unknown as Record<string, (p: unknown) => Rendu>)[String(cle)];
      if (typeof f !== "function") continue;
      try { out.push({ locale, cle: String(cle), mail: f(params) }); } catch { /* paramètres inconnus */ }
    }
  }
  return out;
}

/* ══ ⓪ Le harnais est COMPLET, et il le prouve ═══════════════════════════ */

describe("le jeu de paramètres couvre ce que chaque e-mail exige", () => {
  /**
   * **CE BLOC EXISTE PARCE QUE SON ABSENCE M'A FAIT ANNONCER QUATRE DÉFAUTS
   * QUI N'EXISTAIENT PAS.**
   *
   * `securityAlert`, `newSignIn`, `carrierOnboardingComplete` et `emailChanged`
   * rendaient « undefined » dans leur texte — non parce que le produit est
   * fautif, mais parce que ce fichier ne leur passait pas les bons noms
   * (`attemptCount`, `whenText`, `appUrl`, `newEmailMasked`).
   *
   * *Un détecteur dont l'entrée est incomplète signale ses propres manques comme
   * des défauts du produit* — et c'est la pire sorte de faux positif, parce
   * qu'elle est crédible.
   */
  function parametresExiges(): Map<string, string[]> {
    const source = lire(join(__dirname, "auth-emails.ts"));
    const exiges = new Map<string, string[]>();
    for (const m of source.matchAll(/\n  ([a-zA-Z]+): \(\{([^}]*)\}\) =>/g)) {
      const noms = m[2].split(",").map((n) => n.trim().split(":")[0].trim()).filter(Boolean);
      const deja = exiges.get(m[1]) ?? [];
      exiges.set(m[1], [...new Set([...deja, ...noms])]);
    }
    return exiges;
  }

  it("le balayage trouve bien des signatures à lire", () => {
    expect(parametresExiges().size).toBeGreaterThanOrEqual(10);
  });

  it("aucun paramètre exigé ne manque au jeu d'essai", () => {
    const connus = new Set(Object.keys(PARAMS));
    const manquants: string[] = [];
    for (const [cle, noms] of parametresExiges()) {
      for (const n of noms) if (!connus.has(n)) manquants.push(`${cle}.${n}`);
    }
    expect(manquants).toEqual([]);
  });
});

/* ══ ① Le texte existe, partout ══════════════════════════════════════════ */

describe("chaque e-mail a une version texte", () => {
  it("le balayage porte sur un nombre plausible d'e-mails", () => {
    expect(tous().length).toBeGreaterThanOrEqual(20);
  });

  it("aucune version texte n'est vide", () => {
    const vides = tous()
      .filter(({ mail }) => texteDepuisContenu(mail.content).trim().length < 40)
      .map((e) => `${e.locale}/${e.cle}`);
    expect(vides).toEqual([]);
  });

  it("les deux fonctions d'envoi la calculent — ce n'est pas optionnel en pratique", () => {
    // Le champ est optionnel DANS LE TYPE pour qu'un appelant d'essai puisse
    // ne poser que le HTML. En production, les deux chemins la posent.
    const source = lire(join(RACINE, "packages/libs/email/src/index.ts"));
    expect(source).toContain("texteDepuisContenu(email.content)");
    expect(source).toContain("texteDepuisHtml(String(html))");
    // …et le fournisseur la transmet, sans quoi tout ceci serait décoratif.
    const provider = lire(join(RACINE, "packages/libs/email/src/provider.ts"));
    expect(provider.match(/\.\.\.\(e\.text \? \{ text: e\.text \} : \{\}\)/g) ?? []).toHaveLength(2);
  });
});

/* ══ ② Aucune balise, nulle part ═════════════════════════════════════════ */

describe("la version texte ne contient aucune balise", () => {
  it("ni balise ouvrante, ni entité de balise", () => {
    const coupables: string[] = [];
    for (const { locale, cle, mail } of tous()) {
      const texte = texteDepuisContenu(mail.content);
      if (/<[a-zA-Z/]/.test(texte)) coupables.push(`${locale}/${cle} balise`);
      if (/&(lt|gt|amp|quot|#39);/.test(texte)) coupables.push(`${locale}/${cle} entité`);
    }
    expect(coupables).toEqual([]);
  });

  it("ni clé de traduction brute, ni variable non remplacée", () => {
    // `email.booking.title`, `{{firstName}}`, `undefined`, `null` — les quatre
    // formes que R19.7 nomme.
    const coupables: string[] = [];
    for (const { locale, cle, mail } of tous()) {
      const texte = texteDepuisContenu(mail.content);
      if (/\{\{|\$\{/.test(texte)) coupables.push(`${locale}/${cle} variable`);
      if (/\bundefined\b|\bnull\b|\bNaN\b/.test(texte)) coupables.push(`${locale}/${cle} valeur vide`);
      if (/\b[a-z]+\.[a-z]+\.[a-zA-Z]+\b/.test(texte.replace(/https?:\/\/\S+/g, "").replace(/\S+@\S+/g, "")))
        coupables.push(`${locale}/${cle} clé brute`);
    }
    expect(coupables).toEqual([]);
  });

  it("et le dérivé du HTML non plus — sur les QUINZE gabarits hérités", () => {
    // Pas un échantillon : les quinze. Un gabarit qui saute est un gabarit qui
    // enverra des balises à quelqu'un.
    const gabarits: string[] = [];
    for (const base of ["apps/notification-service/src", "apps/trip-service/src"]) {
      const pile = [join(RACINE, base)];
      while (pile.length > 0) {
        const d = pile.pop() as string;
        for (const e of readdirSync(d)) {
          const c = join(d, e);
          if (statSync(c).isDirectory()) pile.push(c);
          else if (e.endsWith(".ejs")) gabarits.push(c);
        }
      }
    }
    expect(gabarits.length).toBeGreaterThanOrEqual(15);
    for (const g of gabarits) {
      // Le gabarit BRUT contient ses balises ET ses marqueurs EJS ; on éprouve
      // la fonction de nettoyage sur ce pire cas, pas sur un rendu idéal.
      const texte = texteDepuisHtml(lire(g));
      expect(texte).not.toMatch(/<[a-zA-Z/]/);
    }
  });
});

/* ══ ②bis L'ORDRE des opérations du dérivé HTML ══════════════════════════ */

describe("retirer les balises AVANT de décoder les entités, jamais l'inverse", () => {
  /**
   * **CE BLOC A ÉTÉ AJOUTÉ PARCE QU'UN CONTRE-ESSAI EST RESTÉ VERT.**
   *
   * J'ai inversé les deux étapes de `texteDepuisHtml` — décoder puis retirer —
   * et les quatorze fiches sont restées vertes. Le commentaire de la fonction
   * expliquait pourtant pourquoi l'ordre compte ; **rien ne l'éprouvait**.
   *
   * *Une règle expliquée dans un commentaire et gardée par personne n'est pas
   * une règle, c'est un souhait.*
   */
  it("un chevron tapé par un MEMBRE survit au nettoyage", () => {
    // Le membre a écrit « <span>coucou</span> » dans son nom. EJS l'a échappé
    // en entités — c'est correct, et c'est ce qui protège le HTML.
    const html = "<p>Bonjour &lt;span&gt;coucou&lt;/span&gt;,</p>";
    const texte = texteDepuisHtml(html);
    // Dans l'ORDRE JUSTE : le `<p>` disparaît, puis les entités redeviennent du
    // texte. Ce que le membre a tapé est intact.
    expect(texte).toContain("<span>coucou</span>");
    expect(texte).toContain("Bonjour");
    // Dans l'ordre INVERSE, le décodage fabriquerait une « balise » que le
    // retrait supprimerait ensuite : « Bonjour coucou, » — la donnée du membre
    // amputée sans que personne le sache.
    expect(texte).not.toBe("Bonjour coucou,");
  });

  it("et le balisage du GABARIT, lui, disparaît bien", () => {
    // La contrepartie : ce qui vient du gabarit n'a rien à faire dans le texte.
    const texte = texteDepuisHtml('<div style="x"><strong>Titre</strong><br/>Suite</div>');
    expect(texte).not.toMatch(/<[a-zA-Z/]/);
    expect(texte).toContain("Titre");
    expect(texte).toContain("Suite");
  });

  it("`<style>` et `<script>` partent AVEC leur contenu", () => {
    // Sinon des règles CSS atterrissent dans le corps du texte.
    const texte = texteDepuisHtml("<head><style>p{color:red}</style></head><p>Bonjour</p>");
    expect(texte).not.toContain("color:red");
    expect(texte.trim()).toBe("Bonjour");
  });
});

/* ══ ③ Le texte ne perd pas ce qui compte ════════════════════════════════ */

describe("la version texte garde l'essentiel", () => {
  it("le code, sa durée et l'avertissement y sont", () => {
    for (const { mail } of tous()) {
      if (!mail.content.code) continue;
      const texte = texteDepuisContenu(mail.content);
      expect(texte).toContain(OTP);
      expect(texte).toContain(mail.content.code.label);
      if (mail.content.notice) expect(texte).toContain(mail.content.notice.text);
    }
  });

  it("un bouton devient une ADRESSE, pas un mot mort", () => {
    // En texte brut, un libellé sans son URL est un cul-de-sac.
    for (const { mail } of tous()) {
      if (!mail.content.cta) continue;
      const texte = texteDepuisContenu(mail.content);
      expect(texte).toContain(mail.content.cta.url);
      expect(texte).toContain(mail.content.cta.label);
    }
  });

  it("le préheader n'est PAS répété dans le corps", () => {
    // C'est un texte d'aperçu, fait pour la liste de messages. Le remettre en
    // tête du corps le ferait lire deux fois.
    for (const { mail } of tous()) {
      const texte = texteDepuisContenu(mail.content);
      expect(texte.startsWith(mail.content.preheader)).toBe(false);
    }
  });
});

/* ══ ④ Une donnée HOSTILE reste inoffensive — des DEUX côtés ═════════════ */

describe("l'échappement des données du membre n'est pas touché (R19.4)", () => {
  const HOSTILE = { ...PARAMS, firstName: '<script>alert(1)</script>', lastName: "<span>x</span>" };

  it("le HTML échappe le prénom hostile : aucune balise ne sort", () => {
    for (const { mail } of tous(HOSTILE)) {
      const html = renderTransactionalEmail({ locale: "fr", subject: mail.subject, content: mail.content });
      expect(html).not.toContain("<script>");
      expect(html).not.toContain("<span>x</span>");
    }
  });

  it("le TEXTE ne fabrique pas une balise là où le HTML en avait neutralisé une", () => {
    // Le texte vient du CONTENU, pas du HTML : la chaîne hostile y figure telle
    // que le membre l'a tapée — ce qui est correct, le texte brut n'exécute
    // rien — mais elle ne doit jamais avoir été DÉCODÉE depuis une entité.
    for (const { mail } of tous(HOSTILE)) {
      const texte = texteDepuisContenu(mail.content);
      expect(texte).not.toMatch(/&(lt|gt|amp|#39);/);
    }
  });

  it("le gabarit commun garde ses interpolations ÉCHAPPÉES, et aucune brute", () => {
    // La garde de fond : 21 `<%=` et zéro `<%-`. Une seule interpolation brute
    // rouvrirait l'injection pour tous les e-mails à la fois.
    const layout = lire(join(RACINE, "packages/libs/email/src/layout.ts"));
    expect((layout.match(/<%=/g) ?? []).length).toBeGreaterThanOrEqual(20);
    expect(layout).not.toContain("<%-");
  });
});
