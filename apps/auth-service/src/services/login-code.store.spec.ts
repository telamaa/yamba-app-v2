/**
 * login-code.store.spec.ts — la mémoire du barème, avec une Map pour Redis (D158 1D)
 * ===================================================================================
 * Aucun Redis n'est démarré : le magasin déclare le strict minimum dont il a besoin
 * (`MagasinDesEnvois`), et une `Map` munie d'un TTL simulé le remplit. Les fiches tiennent
 * les trois propriétés qui ne se voient pas à la lecture :
 *
 *   · la fenêtre est **fixe** — le TTL se pose au premier envoi et ne bouge plus ;
 *   · `fenetreOuverteAMs` est **déduite du TTL**, donc toujours cohérente avec lui ;
 *   · le blocage ne se journalise **qu'une fois** par fenêtre.
 */
import { LOGIN_CODE_WINDOW_SECONDS } from "../utils/login-code-policy";
import {
  clesDesEnvois,
  enregistrerUnEnvoi,
  lireLEtatDesEnvois,
  oublierLesEnvois,
  premierBlocageDeLaFenetre,
  type MagasinDesEnvois,
} from "./login-code.store";

/** Redis en quatre lignes : une valeur et une échéance par clé, horloge injectée. */
function faireUnMagasin(maintenant: () => number) {
  const données = new Map<string, { valeur: string; echeanceMs: number | null }>();
  const vivante = (k: string) => {
    const e = données.get(k);
    if (!e) return null;
    if (e.echeanceMs !== null && e.echeanceMs <= maintenant()) {
      données.delete(k);
      return null;
    }
    return e;
  };
  const magasin: MagasinDesEnvois = {
    async get(k) {
      return vivante(k)?.valeur ?? null;
    },
    async ttl(k) {
      const e = vivante(k);
      if (!e) return -2; // clé absente
      if (e.echeanceMs === null) return -1; // sans expiration
      return Math.ceil((e.echeanceMs - maintenant()) / 1000);
    },
    async incr(k) {
      const e = vivante(k);
      const n = Number.parseInt(e?.valeur ?? "0", 10) + 1;
      données.set(k, { valeur: String(n), echeanceMs: e?.echeanceMs ?? null });
      return n;
    },
    async expire(k, s) {
      const e = vivante(k);
      if (e) données.set(k, { valeur: e.valeur, echeanceMs: maintenant() + s * 1000 });
      return 1;
    },
    async set(k: string, v: string, _m: "EX", s: number, nx?: "NX") {
      if (nx === "NX" && vivante(k)) return null;
      données.set(k, { valeur: v, echeanceMs: maintenant() + s * 1000 });
      return "OK";
    },
    async del(...ks) {
      for (const k of ks) données.delete(k);
      return ks.length;
    },
  };
  return { magasin, données };
}

const EMAIL = "awa.diop@example.test";

describe("lireLEtatDesEnvois — lire ne doit RIEN écrire (CQS)", () => {
  it("aucune clé : état vierge, et la base n'a pas bougé", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin, données } = faireUnMagasin(() => t);
    expect(await lireLEtatDesEnvois(magasin, EMAIL, t)).toEqual({ envois: 0, dernierEnvoiMs: null, fenetreOuverteAMs: null });
    expect(données.size).toBe(0);
  });
  it("une valeur illisible vaut « aucun envoi », jamais « beaucoup »", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin } = faireUnMagasin(() => t);
    await magasin.set(clesDesEnvois.compte(EMAIL), "trois", "EX", 60);
    await magasin.set(clesDesEnvois.dernier(EMAIL), "hier", "EX", 60);
    const etat = await lireLEtatDesEnvois(magasin, EMAIL, t);
    expect(etat.envois).toBe(0);
    expect(etat.dernierEnvoiMs).toBeNull();
  });
});

describe("enregistrerUnEnvoi — la fenêtre est FIXE, pas glissante (D158 1E)", () => {
  it("le TTL se pose au premier envoi et les suivants ne le rafraîchissent pas", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin } = faireUnMagasin(() => t);

    expect(await enregistrerUnEnvoi(magasin, EMAIL, t)).toBe(1);
    expect(await magasin.ttl(clesDesEnvois.compte(EMAIL))).toBe(LOGIN_CODE_WINDOW_SECONDS);

    t += 10 * 60 * 1000; // dix minutes plus tard
    expect(await enregistrerUnEnvoi(magasin, EMAIL, t)).toBe(2);
    // Une fenêtre GLISSANTE aurait remis 3600 ici — et un tiers aurait pu prolonger
    // indéfiniment le plafond du compte d'un autre.
    expect(await magasin.ttl(clesDesEnvois.compte(EMAIL))).toBe(LOGIN_CODE_WINDOW_SECONDS - 600);
  });
  it("la fenêtre écoulée remet l'état à vierge : rien n'est définitif", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin } = faireUnMagasin(() => t);
    for (let i = 0; i < 5; i += 1) await enregistrerUnEnvoi(magasin, EMAIL, t);
    expect((await lireLEtatDesEnvois(magasin, EMAIL, t)).envois).toBe(5);

    t += (LOGIN_CODE_WINDOW_SECONDS + 1) * 1000;
    expect(await lireLEtatDesEnvois(magasin, EMAIL, t)).toEqual({ envois: 0, dernierEnvoiMs: null, fenetreOuverteAMs: null });
  });
  it("`fenetreOuverteAMs` est DÉDUITE du TTL : les deux ne peuvent pas diverger", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin } = faireUnMagasin(() => t);
    await enregistrerUnEnvoi(magasin, EMAIL, t);

    t += 15 * 60 * 1000;
    const etat = await lireLEtatDesEnvois(magasin, EMAIL, t);
    expect(etat.fenetreOuverteAMs).toBe(t - 15 * 60 * 1000);
    expect(etat.dernierEnvoiMs).toBe(t - 15 * 60 * 1000);
  });
});

describe("oublierLesEnvois — un succès rend le quota sans objet", () => {
  it("les deux clés partent ; le compteur d'ÉCHECS n'est PAS touché (D45)", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin, données } = faireUnMagasin(() => t);
    await enregistrerUnEnvoi(magasin, EMAIL, t);
    await magasin.set(`otp_attempts:login_code:${EMAIL}`, "3", "EX", 86_400); // écrit par le moteur partagé

    await oublierLesEnvois(magasin, EMAIL);
    expect(await magasin.get(clesDesEnvois.compte(EMAIL))).toBeNull();
    expect(await magasin.get(clesDesEnvois.dernier(EMAIL))).toBeNull();
    // Le compteur d'échecs survit : un renvoi — ou une connexion — ne rend jamais d'essais.
    expect(await magasin.get(`otp_attempts:login_code:${EMAIL}`)).toBe("3");
    expect([...données.keys()]).toEqual([`otp_attempts:login_code:${EMAIL}`]);
  });
});

describe("premierBlocageDeLaFenetre — une ligne de journal, pas trois cents", () => {
  it("vrai la première fois, faux ensuite, et redevient vrai à la fenêtre suivante", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin } = faireUnMagasin(() => t);
    expect(await premierBlocageDeLaFenetre(magasin, EMAIL, 1800)).toBe(true);
    expect(await premierBlocageDeLaFenetre(magasin, EMAIL, 1800)).toBe(false);
    expect(await premierBlocageDeLaFenetre(magasin, EMAIL, 1800)).toBe(false);

    t += 1801 * 1000;
    expect(await premierBlocageDeLaFenetre(magasin, EMAIL, 1800)).toBe(true);
  });
  it("un TTL absurde ne pose pas une marque éternelle : repli sur la fenêtre", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin } = faireUnMagasin(() => t);
    await premierBlocageDeLaFenetre(magasin, EMAIL, Number.NaN);
    expect(await magasin.ttl(clesDesEnvois.blocageJournalise(EMAIL))).toBe(LOGIN_CODE_WINDOW_SECONDS);
    await premierBlocageDeLaFenetre(magasin, `autre-${EMAIL}`, -5);
    expect(await magasin.ttl(clesDesEnvois.blocageJournalise(`autre-${EMAIL}`))).toBe(LOGIN_CODE_WINDOW_SECONDS);
  });
});

describe("les clés ne portent aucun secret (D158 1G)", () => {
  it("une clé nomme un compteur et une adresse, jamais un code ni une empreinte", async () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const { magasin, données } = faireUnMagasin(() => t);
    await enregistrerUnEnvoi(magasin, EMAIL, t);
    await premierBlocageDeLaFenetre(magasin, EMAIL, 60);
    for (const [cle, { valeur }] of données) {
      expect(cle).toContain(EMAIL);
      expect(cle).not.toMatch(/otp:|empreinte|poivre|hmac/);
      // Les valeurs sont un compteur, une date en ms, ou la marque « 1 ». Rien de six chiffres.
      expect(valeur).toMatch(/^(1|\d{1,3}|\d{10,16})$/);
    }
  });
});
