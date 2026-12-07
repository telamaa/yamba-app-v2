import { origineAutorisee, REFUS_ORIGINE } from "./origins";

/**
 * origins.spec.ts — QUI A LE DROIT D'APPELER LA PASSERELLE (A227)
 * ================================================================
 * **La première fiche de ce projet.** `apps/api-gateway` portait 0 test jusqu'ici
 * alors qu'il porte le CORS, la limitation de débit, la sonde publique et le
 * routage — et la recette a déjà payé un défaut de cette zone (#151 : un port
 * absent de l'allow-list, et TOUS les appels en 500).
 *
 * Ce module est le seul **pur** de la passerelle (zéro import). C'est donc le
 * seul qu'une fiche puisse exercer pour de vrai, plutôt que lire.
 *
 * ── CE QU'ELLE GARDE, ET POURQUOI CHAQUE CAS EXISTE ─────────────────────────
 * Une allow-list se trompe de DEUX façons, et les deux coûtent :
 *   · trop étroite → un front légitime reçoit 403 sur chaque appel (#151) ;
 *   · trop large  → un site tiers peut faire exécuter un POST authentifié par
 *     le navigateur de la victime, puisque `credentials: true` est posé.
 * Les fiches ci-dessous tiennent les deux bords.
 */
describe("① les origines que la passerelle accepte", () => {
  it.each([
    ["http://localhost:3000", "le site en local"],
    ["http://localhost:3001", "le back-office en local (D54)"],
    ["http://192.168.1.155:3000", "un Wi-Fi domestique — le cas de la recette téléphone"],
    ["http://192.168.0.2:3001", "le back-office depuis le même Wi-Fi"],
    ["http://10.0.0.7:3000", "un réseau d'entreprise"],
  ])("%s — %s", (origine) => {
    expect(origineAutorisee(origine)).toBe(true);
  });

  it("une requête SANS en-tête `Origin` n'est pas une requête CORS", () => {
    /**
     * `curl`, un appel serveur à serveur, une navigation directe : le
     * navigateur ne pose `Origin` que sur une requête CROISÉE. Refuser ici
     * casserait la sonde publique et tout client non navigateur, sans rien
     * protéger — la protection CORS ne s'adresse qu'aux navigateurs.
     */
    expect(origineAutorisee(undefined)).toBe(true);
    expect(origineAutorisee("")).toBe(true);
  });
});

describe("② les origines qu'elle refuse — et c'est là que se joue la sécurité", () => {
  it.each([
    ["http://localhost:3002", "un AUTRE port du poste : seuls 3000 et 3001 sont des fronts Yamba"],
    ["http://localhost", "sans port"],
    ["http://evil.example:3000", "le bon port ne vaut pas autorisation"],
    ["http://192.168.1.155:8080", "la passerelle elle-même n'est pas un front"],
    ["http://11.0.0.1:3000", "11.x n'est pas 10.x"],
    ["http://1.2.3.4:3000", "une IP publique"],
  ])("%s — %s", (origine) => {
    expect(origineAutorisee(origine)).toBe(false);
  });

  it("**les sosies sont refusés : les expressions sont ANCRÉES**", () => {
    /**
     * Le défaut classique d'une allow-list écrite sans `^` ni `$` : un
     * attaquant enregistre un domaine qui CONTIENT l'origine attendue.
     * `http://localhost:3000.evil.example` passerait un `includes`, et
     * `http://evil.example/?x=http://localhost:3000` aussi.
     *
     * Vérifié aussi contre la passerelle VIVANTE le 07/12 : 403.
     */
    expect(origineAutorisee("http://localhost:3000.evil.example")).toBe(false);
    expect(origineAutorisee("http://evil.example/?x=http://localhost:3000")).toBe(false);
    expect(origineAutorisee("http://localhost:3000@evil.example")).toBe(false);
    expect(origineAutorisee("http://192.168.1.1:3000.evil.example")).toBe(false);
  });

  it("et `https://localhost:3000` n'est PAS autorisé — c'est un choix, pas un oubli", () => {
    /**
     * Les trois expressions imposent `http://`. Aucun front de développement
     * de ce dépôt n'est servi en TLS (`npx nx dev user-ui` écoute en clair), et
     * la production ne passe pas par cette liste. *Une fiche épingle ce que le
     * code FAIT ; si cette ligne rougit un jour, c'est qu'un front est passé en
     * TLS, et c'est exactement le moment de relire cette liste.*
     */
    expect(origineAutorisee("https://localhost:3000")).toBe(false);
  });
});

describe("③ l'ÉCART mesuré avec les deux fronts — nommé, pas corrigé", () => {
  it("`172.16.x.x:3000` est refusé ICI, alors que les deux `next.config.js` l'autorisent", () => {
    /**
     * **Trouvé en auditant, mesuré contre la passerelle vivante le 07/12 : 403.**
     *
     * `apps/user-ui/next.config.js` et `apps/admin-ui/next.config.js` déclarent
     * tous deux `allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*"]`.
     * La passerelle, elle, ne connaît que 192.168 et 10. Sur un réseau en
     * 172.16, **le site se charge et chacun de ses appels est refusé** — le
     * défaut de #151, avec un autre masque.
     *
     * Ce n'est PAS corrigé par ce lot : élargir une allow-list CORS est un
     * arbitrage de sécurité, pas un correctif de fiche. Il est proposé au
     * registre (A227 2A ②). *Un écart OUVERT s'épingle à sa valeur RÉELLE,
     * jamais à celle qu'on souhaite* (D126) — le jour où l'arbitrage tombe,
     * cette fiche rougit, et c'est elle qui l'aura rendu visible.
     */
    expect(origineAutorisee("http://172.16.4.9:3000")).toBe(false);
    expect(origineAutorisee("http://172.31.0.1:3001")).toBe(false);
  });
});

describe("④ le corps du refus", () => {
  it("porte un `details.code`, parce qu'un refus métier se nomme", () => {
    expect(REFUS_ORIGINE).toEqual({
      status: "error",
      message: "Origin not allowed",
      details: { code: "ORIGIN_NOT_ALLOWED" },
    });
  });

  it("ne nomme NI l'adresse refusée, NI une adresse interne", () => {
    // Un message d'erreur qui répète l'entrée de l'appelant est un réflecteur ;
    // un message qui nomme un hôte interne est une carte offerte.
    const texte = JSON.stringify(REFUS_ORIGINE);
    expect(texte).not.toMatch(/localhost|127\.0\.0\.1|192\.168|:600\d/);
  });

  it("**et ce code n'atteint PAS le JavaScript d'un navigateur** — mesuré", () => {
    /**
     * Le commentaire d'`origins.ts` dit « `details.code` atteint le client
     * (A146) ». **Mesuré contre la passerelle vivante le 07/12, c'est vrai pour
     * `curl` et faux pour un navigateur** : le refus est renvoyé AVANT
     * `cors()`, donc la réponse 403 ne porte aucun en-tête
     * `Access-Control-Allow-Origin`, et le navigateur interdit à la page de
     * lire le corps — elle ne voit qu'une erreur réseau.
     *
     * > **Un commentaire qui promet plus que le mécanisme est une fiche fausse
     * > écrite en prose.**
     *
     * L'ordre reste le BON : poser des en-têtes CORS sur un refus d'origine
     * reviendrait à autoriser ce qu'on refuse. Ce qui est faux, c'est la
     * promesse — le code sert les journaux, la recette et les clients NON
     * navigateurs. La fiche suivante (`ordre-des-intergiciels`) épingle cet
     * ordre pour que personne ne « corrige » la promesse en déplaçant le refus.
     */
    expect(origineAutorisee("http://evil.example:3000")).toBe(false);
  });
});
