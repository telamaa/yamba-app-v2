/**
 * langue-de-lenvoi.spec.ts — l'e-mail part dans la langue du COMPTE (R20, D273)
 * ================================================================================
 * **CE QUE CETTE FICHE EXISTE POUR EMPÊCHER, et ce n'est pas une hypothèse.**
 *
 * Mesuré le 11/12/2026 sur la pile locale, e-mails capturés par Mailpit, deux
 * comptes de test identiques sauf la langue :
 *
 *   compte `preferredLocale = en` + requête `x-locale: fr` → e-mail FRANÇAIS
 *   compte `preferredLocale = fr` + requête `x-locale: en` → e-mail ANGLAIS
 *
 * Les deux sens inversés. Quatre appels lisaient l'appareil alors qu'ils avaient
 * le compte en main.
 *
 * ── POURQUOI AUCUNE FICHE NE POUVAIT LE VOIR ────────────────────────────────
 * `auth-login-code.controller.spec.ts` posait `preferredLocale: "fr"` dans son
 * montage **et** simulait `localeFromHeaders` en renvoyant `"fr"`. Les deux
 * valeurs coïncidant, la fiche passait que le code lise l'une ou l'autre.
 *
 * *Un montage qui pose le champ ne prouve rien sur le vrai écrivain* — la règle
 * Prisma de ce dépôt, transposée à l'i18n. **D'où la discipline de ce fichier :
 * les deux sources sont TOUJOURS différentes.** Une fiche de langue où le compte
 * et l'en-tête disent la même chose ne distingue rien, et c'est pire qu'absente
 * parce qu'elle rassure.
 *
 * ── ET LA GARDE STRUCTURELLE ────────────────────────────────────────────────
 * La faute et l'usage correct cohabitaient dans le même fichier. La discipline
 * a donc déjà échoué quatre fois là où il aurait suffi de relire. Le dernier
 * `describe` **balaie les contrôleurs** : aucun ne lit `x-locale` ni
 * `accept-language` directement. *Supprimer le choix vaut mieux que documenter
 * le bon choix* (D105, D110).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import { langueDeLEnvoi } from "./langue-de-lenvoi";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/* ══ La règle, avec des valeurs TOUJOURS différentes ══════════════════════ */

describe("langueDeLEnvoi — la langue du compte l'emporte sur celle de l'appareil", () => {
  // L'en-tête dit systématiquement l'INVERSE du compte : c'est la seule façon
  // de savoir laquelle des deux sources a été lue.
  const ENTETES_EN = { "x-locale": "en" };
  const ENTETES_FR = { "x-locale": "fr" };

  it("compte en anglais, appareil en français → anglais", () => {
    expect(langueDeLEnvoi({ preferredLocale: "en" }, ENTETES_FR)).toBe("en");
  });

  it("compte en français, appareil en anglais → français", () => {
    expect(langueDeLEnvoi({ preferredLocale: "fr" }, ENTETES_EN)).toBe("fr");
  });

  it("les deux sens sont couverts, et c'est volontaire", () => {
    // Un seul sens suffirait à passer avec un code qui lirait toujours l'en-tête
    // ET un défaut à "fr". *Un test qui ne peut échouer que dans un sens teste
    // la moitié de la règle.*
    expect(langueDeLEnvoi({ preferredLocale: "en" }, ENTETES_FR)).not.toBe(
      langueDeLEnvoi({ preferredLocale: "fr" }, ENTETES_EN)
    );
  });

  it("une forme régionale du compte est normalisée, et gagne quand même", () => {
    expect(langueDeLEnvoi({ preferredLocale: "en-GB" }, ENTETES_FR)).toBe("en");
    expect(langueDeLEnvoi({ preferredLocale: "EN_US" }, ENTETES_FR)).toBe("en");
  });

  it("une langue inconnue au compte ne sert pas de repli silencieux : on retombe sur `fr`", () => {
    // Ni l'appareil, ni la valeur inconnue : le défaut du dépôt. Sinon une
    // valeur corrompue en base ferait basculer la langue selon le demandeur.
    expect(langueDeLEnvoi({ preferredLocale: "de" }, ENTETES_EN)).toBe("fr");
  });
});

describe("sans compte, et seulement sans compte, l'appareil décide", () => {
  it("`null` explicite → l'en-tête `x-locale`", () => {
    expect(langueDeLEnvoi(null, { "x-locale": "en" })).toBe("en");
    expect(langueDeLEnvoi(null, { "x-locale": "fr" })).toBe("fr");
  });

  it("`undefined` se comporte comme `null`", () => {
    expect(langueDeLEnvoi(undefined, { "x-locale": "en" })).toBe("en");
  });

  it("à défaut d'en-tête dédié, `accept-language` — mais jamais avant le compte", () => {
    expect(langueDeLEnvoi(null, { "accept-language": "en-US,en;q=0.9" })).toBe("en");
    // Le compte reste prioritaire même face à un `accept-language` net.
    expect(langueDeLEnvoi({ preferredLocale: "fr" }, { "accept-language": "en-US,en;q=0.9" })).toBe("fr");
  });

  it("aucune source du tout → `fr`, le défaut du dépôt", () => {
    expect(langueDeLEnvoi(null, {})).toBe("fr");
  });

  it("un champ ABSENT ou vide n'est pas une langue", () => {
    // `preferredLocale` est requis À DÉFAUT dans le schéma : un document écrit
    // avant son introduction peut ne pas l'avoir (défaut de DONNÉES, réparé par
    // `repair-absent-scalars.ts`). On ne doit alors ni jeter, ni inventer.
    expect(langueDeLEnvoi({}, { "x-locale": "en" })).toBe("en");
    expect(langueDeLEnvoi({ preferredLocale: null }, { "x-locale": "en" })).toBe("en");
    expect(langueDeLEnvoi({ preferredLocale: "" }, { "x-locale": "en" })).toBe("en");
    expect(langueDeLEnvoi({ preferredLocale: "   " }, { "x-locale": "en" })).toBe("en");
  });

  it("une valeur non textuelle en base ne fait pas tomber l'envoi", () => {
    const pourri = { preferredLocale: 42 as unknown as string };
    expect(langueDeLEnvoi(pourri, { "x-locale": "en" })).toBe("en");
  });
});

/* ══ Le balayage : plus personne ne peut lire l'appareil en douce ═════════ */

const RACINE = resolve(__dirname, "../../../..");
const CONTROLEURS = join(RACINE, "apps/auth-service/src/controller");

/** Le texte sans ses commentaires : ils CITENT les noms qu'on interdit. */

function controleurs(): Array<readonly [string, string]> {
  return readdirSync(CONTROLEURS)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".spec.ts"))
    .sort()
    .map((f) => [f, sansCommentaires(readFileSync(join(CONTROLEURS, f), "utf-8"))] as const);
}

describe("balayage — aucun contrôleur ne lit la langue de l'appareil directement", () => {
  it("le balayage balaie bien quelque chose (garde-fou du garde-fou)", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    // Mesuré le 11/12/2026 : 20 contrôleurs. Le plancher est posé en dessous
    // pour qu'une réorganisation légitime ne rougisse pas.
    const liste = controleurs();
    expect(liste.length).toBeGreaterThanOrEqual(12);
    expect(liste.some(([f]) => f === "auth.controller.ts")).toBe(true);
    expect(liste.some(([f]) => f === "auth-login-code.controller.ts")).toBe(true);
  });

  it("aucun ne lit `x-locale` ni `accept-language` à la main", () => {
    const fautifs: string[] = [];
    for (const [nom, code] of controleurs()) {
      if (/\[\s*["'`]x-locale["'`]\s*\]/.test(code)) fautifs.push(`${nom} → x-locale`);
      if (/\[\s*["'`]accept-language["'`]\s*\]/.test(code)) fautifs.push(`${nom} → accept-language`);
    }
    expect(fautifs).toEqual([]);
  });

  it("`localeFromHeaders` n'existe plus — elle a été SUPPRIMÉE, pas dépréciée", () => {
    // Elle lisait l'appareil et quatre appels s'en servaient pour un e-mail.
    // La laisser « au cas où » rouvrirait le choix que D273 ferme.
    const aide = sansCommentaires(readFileSync(join(RACINE, "apps/auth-service/src/utils/auth.helper.ts"), "utf-8"));
    expect(aide).not.toMatch(/export\s+const\s+localeFromHeaders/);
    for (const [nom, code] of controleurs()) {
      expect(code.includes("localeFromHeaders")).toBe(false);
      expect(nom.length).toBeGreaterThan(0);
    }
  });

  it("tout contrôleur qui décide d'une langue passe par la porte unique", () => {
    const manquants: string[] = [];
    for (const [nom, code] of controleurs()) {
      const decide = /\blangueDeLEnvoi\s*\(/.test(code);
      const importe = /from\s+["']\.\.\/utils\/langue-de-lenvoi["']/.test(code);
      if (decide && !importe) manquants.push(nom);
    }
    expect(manquants).toEqual([]);
  });
});

describe("la porte est PURE, donc éprouvable (frontière A223)", () => {
  it("elle n'importe aucune infrastructure", () => {
    const src = readFileSync(join(RACINE, "apps/auth-service/src/utils/langue-de-lenvoi.ts"), "utf-8");
    const imports = [...sansCommentaires(src).matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
    expect(imports).toEqual(["@packages/api-contracts"]);
    for (const interdit of ["prisma", "redis", "nodemailer", "express", "@packages/email"]) {
      expect(imports.join(" ")).not.toContain(interdit);
    }
  });
});
