/**
 * contenu-et-traductions.spec.ts — ce que les e-mails DISENT (R19.6 / R19.7, D271)
 * ================================================================================
 * **MESURÉ LE 10/12/2026 : 46 CHAÎNES FRANÇAISES DISAIENT « email ».**
 *
 * `CLAUDE.md` pose la règle depuis longtemps — **« e-mail » en français,
 * « email » en anglais** — et les six dictionnaires la violaient, chacun un peu :
 * auth 18, admin 10, settlement 9, ops 3, messaging 1, admin-trip 4, plus un
 * gabarit. *Une règle écrite dans un document de gouvernance et gardée par
 * personne se défait un mot à la fois.*
 *
 * ── CE QUE CETTE FICHE GARDE ────────────────────────────────────────────────
 * ① **R19.7 — la parité** : chaque e-mail existe dans toutes les langues
 *    déclarées, clé pour clé. Une entrée ajoutée d'un seul côté rougit.
 * ② **R19.6 — la terminologie** : « e-mail » en français, « email » en anglais ;
 *    « Voyageur » / « Traveler » et jamais un identifiant de code.
 * ③ **R19.7 — la propreté** : aucune clé de traduction brute, aucune variable
 *    non remplacée, aucun `undefined`.
 *
 * ── CE QU'ELLE NE PRÉTEND PAS FAIRE ─────────────────────────────────────────
 * **Elle ne traque pas le vouvoiement par le mot « vous ».** Le premier jet le
 * faisait et signalait « jusqu'à ce que **vous** ayez noté tous les deux » —
 * un *vous* PLURIEL, parfaitement correct en tutoiement. *Un détecteur qui ne
 * distingue pas deux sens d'un même mot produit des faux positifs crédibles*,
 * et on finit par l'éteindre (D110). Le tutoiement se relit, il ne se grep pas.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), "utf-8");

const DICTIONNAIRES = [
  "apps/auth-service/src/emails/auth-emails.ts",
  "apps/auth-service/src/emails/admin-emails.ts",
  "apps/notification-service/src/emails/settlement-emails.ts",
  "apps/deal-service/src/emails/ops-emails.ts",
  "apps/message-service/src/emails/messaging-emails.ts",
  "apps/trip-service/src/emails/admin-trip-emails.ts",
] as const;

/** Le bloc d'une langue, délimité par comptage d'accolades. */
function bloc(source: string, langue: "fr" | "en"): string {
  const m = new RegExp(`\\nconst ${langue}\\b[^=]*=\\s*\\{`).exec(source);
  if (!m) return "";
  let profondeur = 1;
  let j = m.index + m[0].length;
  const debut = j;
  while (j < source.length && profondeur > 0) {
    if (source[j] === "{") profondeur += 1;
    else if (source[j] === "}") profondeur -= 1;
    j += 1;
  }
  return source.slice(debut, j);
}

/** Les clés déclarées dans un bloc de langue. */
const cles = (b: string): string[] => [
  ...new Set([...b.matchAll(/\n {2}([a-zA-Z][a-zA-Z0-9]*): \(/g)].map((m) => m[1])),
];

/** Les chaînes affichables d'un bloc (littérales ou gabarits). */
const textes = (b: string): string[] =>
  [...b.matchAll(/"([^"\n]{6,})"|`([^`\n]{6,})`/g)].map((m) => m[1] ?? m[2]);

/* ══ ① R19.7 — la parité entre langues ═══════════════════════════════════ */

describe("chaque e-mail existe dans toutes les langues", () => {
  it.each(DICTIONNAIRES)("%s — mêmes clés en fr et en en", (chemin) => {
    const source = sansCommentaires(lire(chemin));
    const fr = cles(bloc(source, "fr"));
    const en = cles(bloc(source, "en"));
    expect(fr.length).toBeGreaterThan(0); // le balayage doit avoir balayé
    expect([...fr].sort()).toEqual([...en].sort());
  });

  it("le balayage couvre bien les six dictionnaires", () => {
    const total = DICTIONNAIRES.reduce((n, c) => n + cles(bloc(sansCommentaires(lire(c)), "fr")).length, 0);
    expect(total).toBeGreaterThanOrEqual(40);
  });
});

/* ══ ② R19.6 — la terminologie ═══════════════════════════════════════════ */

/** « email » NU — ni une adresse, ni un identifiant, ni `e-mail`. */
const EMAIL_NU = /(?<![-@.\w])email(?![-@.\w])/i;

describe("« e-mail » en français, « email » en anglais", () => {
  it("aucune chaîne FRANÇAISE ne dit « email »", () => {
    // Mesuré avant ce lot : **46** le disaient, dans les six dictionnaires.
    const coupables: string[] = [];
    for (const chemin of DICTIONNAIRES) {
      for (const t of textes(bloc(sansCommentaires(lire(chemin)), "fr"))) {
        if (EMAIL_NU.test(t)) coupables.push(`${chemin.split("/").pop()} :: ${t.slice(0, 60)}`);
      }
    }
    expect(coupables).toEqual([]);
  });

  it("et aucune chaîne ANGLAISE ne dit « e-mail »", () => {
    // La règle a deux côtés : la corriger dans un seul sens la casserait.
    const coupables: string[] = [];
    for (const chemin of DICTIONNAIRES) {
      for (const t of textes(bloc(sansCommentaires(lire(chemin)), "en"))) {
        if (/(?<![-\w])e-mail/i.test(t)) coupables.push(`${chemin.split("/").pop()} :: ${t.slice(0, 60)}`);
      }
    }
    expect(coupables).toEqual([]);
  });

  it("le rôle s'appelle « Voyageur » / « Traveler », jamais un identifiant de code", () => {
    // A144 : les identifiants (`becomeYamber`, `superTripper`) ne sont pas des
    // mots du produit et n'ont rien à faire dans un texte lu par un membre.
    for (const chemin of DICTIONNAIRES) {
      const source = sansCommentaires(lire(chemin));
      for (const langue of ["fr", "en"] as const) {
        for (const t of textes(bloc(source, langue))) {
          expect(t).not.toMatch(/\bYamber\b/);
          expect(t).not.toMatch(/\bsuperTripper\b/);
        }
      }
    }
  });
});

/* ══ ③ R19.7 — la propreté des chaînes ═══════════════════════════════════ */

describe("aucune chaîne ne laisse voir la plomberie", () => {
  it("ni clé de traduction brute, ni variable non remplacée", () => {
    const coupables: string[] = [];
    for (const chemin of DICTIONNAIRES) {
      const source = sansCommentaires(lire(chemin));
      for (const langue of ["fr", "en"] as const) {
        for (const t of textes(bloc(source, langue))) {
          if (/\{\{\w+\}\}/.test(t)) coupables.push(`${chemin} variable {{}}`);
          // Une clé de traduction : trois segments pointés, sans espace, hors URL.
          const sansUrl = t.replace(/https?:\/\/\S+/g, "").replace(/\S+@\S+/g, "");
          if (/(?:^|\s)[a-z]+\.[a-z]+\.[a-zA-Z]+(?:\s|$)/.test(sansUrl)) {
            coupables.push(`${chemin} clé brute :: ${t.slice(0, 50)}`);
          }
        }
      }
    }
    expect(coupables).toEqual([]);
  });

  it("aucune valeur vide n'est écrite en dur", () => {
    for (const chemin of DICTIONNAIRES) {
      const source = sansCommentaires(lire(chemin));
      for (const langue of ["fr", "en"] as const) {
        for (const t of textes(bloc(source, langue))) {
          expect(t).not.toMatch(/\b(undefined|NaN)\b/);
        }
      }
    }
  });
});
