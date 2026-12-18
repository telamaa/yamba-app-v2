/**
 * liens-et-reponse.spec.ts — où un e-mail MÈNE, et à qui on RÉPOND (R19.10/11/12, D272)
 * ================================================================================
 * **DEUX DÉFAUTS MESURÉS, ET ILS SE RESSEMBLENT : l'e-mail promet quelque chose
 * que l'environnement ne tient pas.**
 *
 * ① **Onze fabrications d'URL** écrivaient `process.env.X || "http://localhost:3000"`
 *    sans aucune garde de production. Une variable oubliée au déploiement
 *    n'aurait rien cassé, rien journalisé — juste envoyé des liens morts.
 *
 * ② **Deux e-mails disaient « réponds à cet e-mail »** alors qu'aucun `replyTo`
 *    n'existait et que l'expéditeur vaut `no-reply@…`. La phrase s'adresse à
 *    quelqu'un qui conteste une décision **sur son argent**.
 *
 * ── CE QUI ÉTAIT DÉJÀ PROPRE, ET LE DIRE COMPTE AUTANT ──────────────────────
 * Aucun jeton, aucun secret, aucune signature ne voyage dans un lien ; aucune
 * adresse de lieu d'échange n'apparaît dans un gabarit ; le code de livraison
 * non plus (D266). **Les trois interdits les plus graves de R19.11 étaient
 * tenus** — *mesurer ce qui ne casse pas évite d'écrire du code pour un
 * problème absent* (D264).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  NOMS_DE_L_ADRESSE_DU_SITE,
  adresseDeReponse,
  adresseDuSite,
} from "@packages/email";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), "utf-8");

/** Rend l'environnement tel qu'il était : une fiche ne laisse pas de trace. */
function avecEnv(valeurs: Record<string, string | undefined>, faire: () => void): void {
  const avant = { ...process.env };
  try {
    for (const [k, v] of Object.entries(valeurs)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    faire();
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in avant)) delete process.env[k];
    Object.assign(process.env, avant);
  }
}

const SANS_ADRESSES = Object.fromEntries(
  [...NOMS_DE_L_ADRESSE_DU_SITE, "ADMIN_UI_URL"].map((n) => [n, undefined])
) as Record<string, undefined>;

/* ══ ① R19.10 — aucun lien mort n'est servi en production ════════════════ */

describe("l'adresse du site refuse de mentir en production", () => {
  it("hors production, le repli local reste — c'est là qu'il est juste", () => {
    avecEnv({ ...SANS_ADRESSES, NODE_ENV: "development" }, () => {
      expect(adresseDuSite()).toBe("http://localhost:3000");
    });
  });

  it("en production SANS adresse, elle JETTE au lieu de servir localhost", () => {
    // Le précédent est A220 : le fournisseur `fake` est refusé en production
    // même demandé explicitement. Ici, l'absence de configuration est refusée
    // de la même façon — *un lien mort chez un membre est un échec silencieux.*
    avecEnv({ ...SANS_ADRESSES, NODE_ENV: "production" }, () => {
      expect(() => adresseDuSite()).toThrow(/Aucune adresse/);
    });
  });

  it("en production avec une adresse LOCALE posée, elle jette aussi", () => {
    // Le cas le plus traître : la variable EXISTE, donc rien ne manque — elle
    // pointe simplement au mauvais endroit.
    avecEnv({ ...SANS_ADRESSES, NODE_ENV: "production", USER_APP_URL: "http://localhost:3000" }, () => {
      expect(() => adresseDuSite()).toThrow(/production/);
    });
    avecEnv({ ...SANS_ADRESSES, NODE_ENV: "production", USER_APP_URL: "http://127.0.0.1:3000" }, () => {
      expect(() => adresseDuSite()).toThrow(/production/);
    });
  });

  it("elle accepte les TROIS noms, parce que trois existent déjà", () => {
    // Les unifier d'un coup casserait un déploiement qui n'en pose qu'un.
    for (const nom of NOMS_DE_L_ADRESSE_DU_SITE) {
      avecEnv({ ...SANS_ADRESSES, NODE_ENV: "production", [nom]: "https://yamba.app" }, () => {
        expect(adresseDuSite()).toBe("https://yamba.app");
      });
    }
  });

  it("et elle retire le slash final, pour ne jamais produire « //fr »", () => {
    avecEnv({ ...SANS_ADRESSES, USER_APP_URL: "https://yamba.app/" }, () => {
      expect(adresseDuSite()).toBe("https://yamba.app");
    });
  });
});

/* ══ ② R19.11 — on répond à quelqu'un, ou on ne le promet pas ════════════ */

describe("l'adresse de réponse", () => {
  it("vient de EMAIL_REPLY_TO, sinon de SUPPORT_EMAIL", () => {
    avecEnv({ EMAIL_REPLY_TO: "aide@yamba.app", SUPPORT_EMAIL: "x@y.z" }, () => {
      expect(adresseDeReponse()).toBe("aide@yamba.app");
    });
    avecEnv({ EMAIL_REPLY_TO: undefined, SUPPORT_EMAIL: "support@yamba.app" }, () => {
      expect(adresseDeReponse()).toBe("support@yamba.app");
    });
  });

  it("refuse une adresse « no-reply » : ce serait le cul-de-sac qu'on corrige", () => {
    avecEnv({ EMAIL_REPLY_TO: "no-reply@yamba.app", SUPPORT_EMAIL: undefined }, () => {
      expect(adresseDeReponse()).toBeUndefined();
    });
    avecEnv({ EMAIL_REPLY_TO: "noreply@yamba.app", SUPPORT_EMAIL: undefined }, () => {
      expect(adresseDeReponse()).toBeUndefined();
    });
  });

  it("rend `undefined` quand rien n'est posé — on n'invente pas une boîte", () => {
    avecEnv({ EMAIL_REPLY_TO: undefined, SUPPORT_EMAIL: undefined }, () => {
      expect(adresseDeReponse()).toBeUndefined();
    });
  });

  it("les DEUX chemins d'envoi la posent, et les DEUX fournisseurs la transmettent", () => {
    const envoi = sansCommentaires(lire("packages/libs/email/src/index.ts"));
    expect(envoi.match(/replyTo: adresseDeReponse\(\)/g) ?? []).toHaveLength(2);
    const provider = sansCommentaires(lire("packages/libs/email/src/provider.ts"));
    expect(provider).toContain("reply_to: e.replyTo"); // Resend, en snake_case
    expect(provider).toContain("replyTo: e.replyTo"); // Nodemailer, en camelCase
  });
});

/* ══ ③ R19.11 — ce qui ne doit JAMAIS voyager ════════════════════════════ */

describe("aucun secret, aucune adresse privée dans un e-mail", () => {
  /** Tous les gabarits et dictionnaires d'e-mail du dépôt. */
  function sourcesDEmail(): string[] {
    const out: string[] = [];
    for (const service of ["auth", "notification", "deal", "trip", "message"]) {
      const pile = [join(RACINE, `apps/${service}-service/src`)];
      while (pile.length > 0) {
        const d = pile.pop() as string;
        for (const e of readdirSync(d)) {
          const c = join(d, e);
          if (statSync(c).isDirectory()) pile.push(c);
          else if (e.endsWith(".ejs") || (/email/i.test(e) && e.endsWith(".ts") && !e.endsWith(".spec.ts")))
            out.push(c.slice(RACINE.length + 1));
        }
      }
    }
    return out;
  }

  it("le balayage trouve bien des sources à examiner", () => {
    expect(sourcesDEmail().length).toBeGreaterThanOrEqual(20);
  });

  it("aucun jeton ni secret n'est interpolé dans un e-mail", () => {
    const coupables: string[] = [];
    for (const f of sourcesDEmail()) {
      const s = sansCommentaires(lire(f));
      // On vise l'INTERPOLATION d'une valeur sensible, pas le mot « token »
      // qui a sa place dans une phrase ou un commentaire de code.
      if (/\$\{[^}]*\b(accessToken|refreshToken|jti|apiKey|secret)\b[^}]*\}/i.test(s))
        coupables.push(`${f} jeton`);
      if (/<%=[^%]*\b(accessToken|refreshToken|jti|apiKey|secret)\b[^%]*%>/i.test(s))
        coupables.push(`${f} jeton (ejs)`);
    }
    expect(coupables).toEqual([]);
  });

  it("aucune adresse de lieu d'échange n'apparaît dans un gabarit", () => {
    // Elle n'est servie qu'aux deux parties d'une réservation ACCEPTÉE (D232) :
    // un e-mail la sortirait de ce régime sans que personne le décide.
    for (const f of sourcesDEmail()) {
      expect(sansCommentaires(lire(f))).not.toMatch(/\baddressLine\b/);
    }
  });
});
