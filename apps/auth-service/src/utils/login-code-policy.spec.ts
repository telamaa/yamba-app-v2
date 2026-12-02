/**
 * login-code-policy.spec.ts — le barème de renvoi, à horloge simulée (D158 1D)
 * ============================================================================
 * Les fiches épinglent des PROPRIÉTÉS, pas les trois nombres du jour : qu'une attente
 * décroisse, qu'un plafond se purge, qu'un état illisible refuse. Les nombres eux-mêmes
 * sont lus dans la règle (`LOGIN_CODE_RESEND_DELAYS_SECONDS`) sauf là où la fiche existe
 * justement pour les tenir — le barème croissant et le plafond de cinq.
 */
import {
  LOGIN_CODE_MAX_PER_WINDOW,
  LOGIN_CODE_RESEND_DELAYS_SECONDS,
  LOGIN_CODE_WINDOW_SECONDS,
  delaiApres,
  verdictDeRenvoi,
  type EtatDesEnvois,
} from "./login-code-policy";

const T0 = Date.UTC(2026, 11, 2, 10, 0, 0); // 02/12/2026 10:00:00 UTC
const etat = (p: Partial<EtatDesEnvois> = {}): EtatDesEnvois => ({ envois: 0, dernierEnvoiMs: null, fenetreOuverteAMs: null, ...p });

describe("delaiApres — 60 s, 2 min, 5 min, puis stable (D158 1D)", () => {
  it("le barème CROÎT puis se stabilise : un délai qui doublerait sans fin serait un blocage définitif déguisé", () => {
    expect(delaiApres(1)).toBe(60);
    expect(delaiApres(2)).toBe(120);
    expect(delaiApres(3)).toBe(300);
    expect(delaiApres(4)).toBe(300);
    expect(delaiApres(99)).toBe(300);
    // Et il ne décroît JAMAIS : la propriété vaut quels que soient les nombres choisis.
    for (let n = 2; n <= 10; n += 1) expect(delaiApres(n)).toBeGreaterThanOrEqual(delaiApres(n - 1));
  });
  it("aucun envoi connu : le premier palier, pas zéro", () => {
    expect(delaiApres(0)).toBe(LOGIN_CODE_RESEND_DELAYS_SECONDS[0]);
    expect(delaiApres(-5)).toBe(LOGIN_CODE_RESEND_DELAYS_SECONDS[0]);
    expect(delaiApres(Number.NaN)).toBe(LOGIN_CODE_RESEND_DELAYS_SECONDS[0]);
  });
});

describe("verdictDeRenvoi — le premier code (D158 1D)", () => {
  it("aucun envoi dans la fenêtre : autorisé, et l'écran sait déjà combien attendre après", () => {
    const v = verdictDeRenvoi(etat(), T0);
    expect(v).toEqual({ autorise: true, prochainDelaiSecondes: 60, envoisRestants: LOGIN_CODE_MAX_PER_WINDOW - 1 });
  });
});

describe("verdictDeRenvoi — le cooldown croissant", () => {
  it("après un envoi, 59 s refusent et 60 s passent", () => {
    const base = etat({ envois: 1, dernierEnvoiMs: T0, fenetreOuverteAMs: T0 });
    expect(verdictDeRenvoi(base, T0 + 59_000)).toEqual({ autorise: false, raison: "COOLDOWN", attendreSecondes: 1 });
    expect(verdictDeRenvoi(base, T0 + 60_000).autorise).toBe(true);
  });
  it("après DEUX envois c'est deux minutes, après TROIS c'est cinq : le deuxième renvoi ne coûte pas le prix du premier", () => {
    const deux = etat({ envois: 2, dernierEnvoiMs: T0, fenetreOuverteAMs: T0 });
    expect(verdictDeRenvoi(deux, T0 + 60_000)).toEqual({ autorise: false, raison: "COOLDOWN", attendreSecondes: 60 });
    expect(verdictDeRenvoi(deux, T0 + 120_000).autorise).toBe(true);
    const trois = etat({ envois: 3, dernierEnvoiMs: T0, fenetreOuverteAMs: T0 });
    expect(verdictDeRenvoi(trois, T0 + 120_000)).toEqual({ autorise: false, raison: "COOLDOWN", attendreSecondes: 180 });
    expect(verdictDeRenvoi(trois, T0 + 300_000).autorise).toBe(true);
  });
  it("l'attente DÉCROÎT seconde par seconde et n'annonce jamais zéro", () => {
    const base = etat({ envois: 1, dernierEnvoiMs: T0, fenetreOuverteAMs: T0 });
    const attentes = [0, 10, 30, 59].map((s) => {
      const v = verdictDeRenvoi(base, T0 + s * 1000);
      return v.autorise ? 0 : v.attendreSecondes;
    });
    expect(attentes).toEqual([60, 50, 30, 1]);
    for (const a of attentes) expect(a).toBeGreaterThan(0);
  });
});

describe("verdictDeRenvoi — le plafond, et le fait qu'il se purge seul (D158 1E)", () => {
  it("cinq codes envoyés : refus QUOTA, avec le reste de la fenêtre et non le délai du palier", () => {
    const plein = etat({ envois: LOGIN_CODE_MAX_PER_WINDOW, dernierEnvoiMs: T0 + 600_000, fenetreOuverteAMs: T0 });
    const v = verdictDeRenvoi(plein, T0 + 900_000); // 15 min après l'ouverture
    expect(v).toEqual({ autorise: false, raison: "QUOTA", attendreSecondes: LOGIN_CODE_WINDOW_SECONDS - 900 });
  });
  it("le plafond passe AVANT le cooldown : une seule cause, un seul refus", () => {
    // Au plafond ET dans le cooldown : c'est le plafond qui est annoncé, sinon le membre
    // attendrait cinq minutes pour se faire refuser une seconde fois.
    const v = verdictDeRenvoi(etat({ envois: LOGIN_CODE_MAX_PER_WINDOW, dernierEnvoiMs: T0, fenetreOuverteAMs: T0 }), T0 + 1_000);
    expect(v).toMatchObject({ raison: "QUOTA" });
  });
  it("la fenêtre écoulée n'est plus un verrou : rien ici n'est définitif", () => {
    // Une heure plus tard, Redis a perdu le compteur : l'état REDEVIENT vierge, et il
    // n'existe aucun chemin par lequel un tiers prolongerait le blocage.
    expect(verdictDeRenvoi(etat(), T0 + 3_600_000).autorise).toBe(true);
    // Et même avec un compteur resté en place, l'attente ne dépasse jamais la fenêtre.
    const v = verdictDeRenvoi(etat({ envois: 9, dernierEnvoiMs: T0, fenetreOuverteAMs: T0 }), T0);
    expect(v.autorise).toBe(false);
    if (!v.autorise) expect(v.attendreSecondes).toBeLessThanOrEqual(LOGIN_CODE_WINDOW_SECONDS);
  });
  it("les envois restants décomptent CET envoi : le cinquième annonce zéro, pas un", () => {
    const restants = [0, 1, 2, 3, 4].map((envois) => {
      const v = verdictDeRenvoi(etat({ envois, dernierEnvoiMs: T0 - 3_600_000, fenetreOuverteAMs: T0 - 3_600_000 }), T0);
      return v.autorise ? v.envoisRestants : -1;
    });
    expect(restants).toEqual([4, 3, 2, 1, 0]);
  });
});

describe("verdictDeRenvoi — un état illisible REFUSE (propriété ③)", () => {
  it("compteur positif sans date de dernier envoi : délai plein, pas d'autorisation", () => {
    expect(verdictDeRenvoi(etat({ envois: 3, dernierEnvoiMs: null, fenetreOuverteAMs: T0 }), T0)).toEqual({ autorise: false, raison: "COOLDOWN", attendreSecondes: 300 });
  });
  it("NaN partout : refus, parce que toute comparaison avec NaN est fausse et laisserait passer", () => {
    expect(verdictDeRenvoi(etat({ envois: 2, dernierEnvoiMs: Number.NaN, fenetreOuverteAMs: Number.NaN }), T0).autorise).toBe(false);
    expect(verdictDeRenvoi(etat({ envois: 2, dernierEnvoiMs: T0 }), Number.NaN).autorise).toBe(false);
    // Un compteur illisible, lui, vaut « aucun envoi » : il ne doit pas fermer la porte
    // d'entrée à quelqu'un qui n'a rien demandé.
    expect(verdictDeRenvoi(etat({ envois: Number.NaN }), T0).autorise).toBe(true);
  });
  it("une horloge qui recule n'autorise pas : une date d'envoi dans le FUTUR reste un envoi récent", () => {
    const v = verdictDeRenvoi(etat({ envois: 1, dernierEnvoiMs: T0 + 10_000, fenetreOuverteAMs: T0 }), T0);
    expect(v).toEqual({ autorise: false, raison: "COOLDOWN", attendreSecondes: 60 });
  });
});

describe("le barème de renvoi n'est PAS celui des échecs de saisie (D45, D158 1D)", () => {
  it("rien ici ne lit ni n'écrit un compteur d'échecs : les deux barèmes comptent deux choses", () => {
    // Un renvoi ne doit jamais rendre des essais : les confondre donnerait cinq essais de
    // plus par e-mail demandé. La preuve se lit dans la source — aucune frontière de
    // module ne l'empêcherait sinon.
    const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "login-code-policy.ts"), "utf-8");
    const code = source
      .split("\n")
      .filter((l: string) => !l.trim().startsWith("*") && !l.trim().startsWith("//") && !l.trim().startsWith("/*"))
      .join("\n");
    expect(code).not.toMatch(/otp-policy|otpAttempts|attemptsLeft|import/);
  });
});
