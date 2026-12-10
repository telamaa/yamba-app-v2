/**
 * aucun-code-dans-lapercu.spec.ts — un code ne s'affiche pas sur un écran verrouillé (R19.1, D266)
 * ================================================================================
 * **LE RISQUE N'EST PAS LA BOÎTE AUX LETTRES, C'EST LE TÉLÉPHONE POSÉ SUR UNE TABLE.**
 *
 * Un objet d'e-mail et son préheader s'affichent dans la notification, donc **sur
 * l'écran verrouillé**. Un code à usage unique qui s'y trouve n'a plus besoin
 * d'être *reçu* : il suffit d'être *vu*. Le facteur de possession tombe.
 *
 * Mesuré le 10/12/2026 en RENDANT les e-mails plutôt qu'en les lisant : **dix
 * objets** portaient la séquence de six chiffres — cinq parcours × deux langues,
 * tous composés par un assembleur `objetAvecCode(otp, suite)` qui mettait le
 * code **en premier mot**. C'était un choix délibéré (D160 1A), renversé par
 * l'utilisateur.
 *
 * ── POURQUOI UN BALAYAGE ET NON UNE LISTE ───────────────────────────────────
 * Une fiche qui nommerait les cinq parcours serait fausse au sixième, **en
 * silence**. Celle-ci rend **tout le dictionnaire**, dans **toutes** les langues
 * déclarées, et refuse toute séquence de six chiffres. Un e-mail neuf qui en
 * porterait une rougit sans que personne ait eu à y penser.
 *
 * Elle regarde **aussi les autres services** : auth n'est pas le seul à écrire
 * des objets. Les sources sont lues au `readFileSync`, jamais importées (D93) —
 * un `import` à travers une frontière de projet est une dépendance de
 * construction.
 *
 * ── CE QU'ELLE NE PRÉTEND PAS ÊTRE ──────────────────────────────────────────
 * Elle ne dit rien du RENDU (clients de messagerie, thème sombre, images
 * bloquées) : cela se regarde, cela ne se teste pas ici. Et elle ne garantit pas
 * qu'un objet soit *bon* — seulement qu'il ne trahit pas.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { SUPPORTED_LOCALES } from "@packages/api-contracts";

import { AUTH_EMAILS, AUTH_EMAIL_KEYS, type AuthEmailDictionary } from "./auth-emails";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(chemin, "utf-8");
const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");

/** Six chiffres d'affilée : la forme de tous les codes de l'app (OTP, remise). */
const SIX_CHIFFRES = /\d{6}/;

/** De quoi appeler n'importe quelle entrée du dictionnaire sans la connaître. */
const PARAMS = {
  otp: "428913",
  expiresInMinutes: 10,
  firstName: "Marven",
  lastName: "Mabiala",
  email: "test@example.invalid",
  supportEmail: "support@example.invalid",
  url: "https://yamba.app/x",
  ctaUrl: "https://yamba.app/x",
  step: "submitted",
  seconds: 900,
  device: "iPhone",
  ip: "203.0.113.7",
  when: "maintenant",
  reason: "motif",
  amount: "12 €",
  city: "Paris",
  isRegister: true,
} as const;

type Rendu = { subject: string; content: { preheader: string } };

/** Tout ce que le dictionnaire sait produire, dans toutes les langues. */
function tousLesEmails(): Array<{ locale: string; cle: string; mail: Rendu }> {
  const sortie: Array<{ locale: string; cle: string; mail: Rendu }> = [];
  for (const locale of SUPPORTED_LOCALES) {
    for (const cle of AUTH_EMAIL_KEYS) {
      const fabrique = (
        AUTH_EMAILS[locale] as unknown as Record<string, (p: unknown) => Rendu>
      )[cle as keyof AuthEmailDictionary as unknown as string];
      if (typeof fabrique !== "function") continue;
      try {
        sortie.push({ locale, cle: String(cle), mail: fabrique(PARAMS) });
      } catch {
        // Une entrée qui exige des paramètres qu'on ne sait pas fabriquer est
        // IGNORÉE plutôt que déclarée saine — et le compte ci-dessous le dit.
      }
    }
  }
  return sortie;
}

/* ══ ① Le balayage a bien balayé ═════════════════════════════════════════ */

describe("le balayage porte sur tout le dictionnaire, dans toutes les langues", () => {
  it("il rend un nombre plausible d'e-mails", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(tousLesEmails().length).toBeGreaterThanOrEqual(20);
  });

  it("il couvre CHAQUE langue déclarée par l'app", () => {
    // Une langue ajoutée sans e-mail traduit doit se voir ici, pas en recette.
    const vus = new Set(tousLesEmails().map((e) => e.locale));
    for (const locale of SUPPORTED_LOCALES) expect(vus.has(locale)).toBe(true);
  });

  it("les cinq parcours à code sont bien dans le lot", () => {
    const cles = new Set(tousLesEmails().map((e) => e.cle));
    for (const attendu of ["verifyEmail", "loginCode", "resetPassword", "sudoCode", "verifyNewEmail"]) {
      expect(cles.has(attendu)).toBe(true);
    }
  });
});

/* ══ ② La règle, sur l'objet ET sur le préheader ═════════════════════════ */

describe("aucun code dans l'objet ni dans le préheader (R19.1)", () => {
  it("aucun objet ne contient six chiffres d'affilée", () => {
    const coupables = tousLesEmails()
      .filter((e) => SIX_CHIFFRES.test(e.mail.subject))
      .map((e) => `${e.locale}/${e.cle} → ${e.mail.subject}`);
    expect(coupables).toEqual([]);
  });

  it("aucun préheader ne contient six chiffres d'affilée", () => {
    const coupables = tousLesEmails()
      .filter((e) => SIX_CHIFFRES.test(e.mail.content.preheader))
      .map((e) => `${e.locale}/${e.cle} → ${e.mail.content.preheader}`);
    expect(coupables).toEqual([]);
  });

  it("et aucun des deux ne contient la valeur du code, quelle que soit sa forme", () => {
    // Ceinture et bretelles : si un jour un code n'a plus six chiffres, la règle
    // tient encore. On cherche la VALEUR injectée, pas son gabarit.
    for (const { locale, cle, mail } of tousLesEmails()) {
      expect(`${locale}/${cle} ${mail.subject}`).not.toContain(PARAMS.otp);
      expect(`${locale}/${cle} ${mail.content.preheader}`).not.toContain(PARAMS.otp);
    }
  });
});

/* ══ ③ Les autres services écrivent aussi des objets ═════════════════════ */

describe("les objets des AUTRES services ne citent aucune variable de code", () => {
  const SERVICES = [
    "apps/notification-service/src",
    "apps/deal-service/src",
    "apps/trip-service/src",
    "apps/message-service/src",
  ];

  /** Toutes les lignes qui composent un objet d'e-mail, hors fiches. */
  function lignesDObjet(): string[] {
    const lignes: string[] = [];
    for (const service of SERVICES) {
      const pile = [join(RACINE, service)];
      while (pile.length > 0) {
        const dossier = pile.pop() as string;
        for (const entree of readdirSync(dossier)) {
          const chemin = join(dossier, entree);
          if (statSync(chemin).isDirectory()) {
            pile.push(chemin);
            continue;
          }
          if (!/\.(ts|ejs)$/.test(entree) || entree.endsWith(".spec.ts")) continue;
          for (const ligne of nu(lire(chemin)).split("\n")) {
            if (/\bsubject\s*:/.test(ligne) && !/subject\??\s*:\s*string/.test(ligne)) {
              lignes.push(`${service}/${entree} :: ${ligne.trim()}`);
            }
          }
        }
      }
    }
    return lignes;
  }

  it("le balayage trouve bien des objets à examiner", () => {
    expect(lignesDObjet().length).toBeGreaterThanOrEqual(10);
  });

  it("aucun n'interpole une variable de code", () => {
    // `otp`, `code`, `deliveryCode`, `pin`… — la VALEUR, pas le mot « code »,
    // qui a toute sa place dans « Nouveau code pour ton envoi Paris → Abidjan ».
    const motif = /\$\{[^}]*\b(otp|deliveryCode|pinCode|secretCode|verificationCode)\b[^}]*\}|<%=[^%]*\b(otp|deliveryCode)\b[^%]*%>/i;
    const coupables = lignesDObjet().filter((l) => motif.test(l));
    expect(coupables).toEqual([]);
  });

  it("le code de livraison ne voyage dans AUCUN e-mail (règle non négociable)", () => {
    // Elle est plus ancienne que R19.1 et plus forte : le code de remise ne doit
    // apparaître ni dans un événement, ni dans un e-mail — ni objet, ni corps.
    for (const service of SERVICES) {
      const pile = [join(RACINE, service)];
      while (pile.length > 0) {
        const dossier = pile.pop() as string;
        for (const entree of readdirSync(dossier)) {
          const chemin = join(dossier, entree);
          if (statSync(chemin).isDirectory()) {
            pile.push(chemin);
            continue;
          }
          if (!entree.endsWith(".ejs")) continue;
          expect(lire(chemin)).not.toMatch(/deliveryCode/);
        }
      }
    }
  });
});
