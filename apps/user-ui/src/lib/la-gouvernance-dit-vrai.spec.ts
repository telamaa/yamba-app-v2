import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * la-gouvernance-dit-vrai.spec.ts — `CLAUDE.md` SUIT LA CI, PAS L'INVERSE (D225)
 * ================================================================================
 * `CLAUDE.md` est lu avant toute tâche non triviale : une session y puise ses
 * prémisses. **Une affirmation fausse n'y coûte pas une relecture, elle oriente
 * un travail entier.**
 *
 * Le 05/12 il en portait trois : un chiffre d'audit vieux de trois mois (18
 * annoncées, **70** mesurées, dont **8 critiques**), le cadrage qui allait avec
 * (« la plupart sont des downgrades Nx » — alors que 18 graves ont un correctif
 * non majeur), et **deux comptes de contrôles qui se contredisaient dans le même
 * paragraphe**.
 *
 * ── CE QUE CETTE FICHE GARDE, ET CE QU'ELLE NE GARDE PAS ────────────────────
 * Elle garde ce qui est **vérifiable hors ligne et stable** : les noms des jobs
 * de `ci.yml`. Un job ajouté à la CI doit être nommé dans `CLAUDE.md` ; un nom
 * cité qui a disparu de la CI est un mensonge archivé.
 *
 * Elle ne garde **pas** le chiffre de `npm audit` : il change au gré des avis
 * publiés, sans qu'une ligne du dépôt ne bouge, et une fiche qui le fixerait
 * rougirait pour rien. Il reçoit ce que le handoff du 03/12 a appris — **sa
 * date**. *Un chiffre dans un document de gouvernance porte sa date, ou il
 * ment.*
 *
 * ── ELLE VISE UN NOM, JAMAIS UNE TOURNURE ───────────────────────────────────
 * Reformuler une phrase de `CLAUDE.md` ne doit pas la faire rougir : ce dépôt a
 * payé sept fois, ce mois-ci, une fiche qui visait un MOT au lieu d'un USAGE —
 * et une fiche à faux positifs finit désactivée.
 */

const RACINE = resolve(__dirname, "../../../..");

const lire = (relatif: string): string => readFileSync(resolve(RACINE, relatif), "utf8");

/**
 * Les noms de jobs de `ci.yml`, **matrices dépliées**. C'est exactement ce que
 * GitHub publie comme contexte de statut, donc ce que la protection de branche
 * exige par nom.
 */
function jobsDeLaCI(): string[] {
  const y = lire(".github/workflows/ci.yml");
  const noms: string[] = [];
  // Un job = une clé à deux espaces d'indentation, jusqu'à la suivante.
  // `$` sous le drapeau `m` marque la fin d'une LIGNE, pas de l'entrée : le
  // bloc paresseux s'arrêtait donc à la première, et seuls les jobs sans
  // matrice étaient trouvés. `(?![\s\S])` est la vraie fin d'entrée.
  const blocs = y.matchAll(/^ {2}([a-z0-9_-]+):\n([\s\S]*?)(?=\n {2}[a-z0-9_-]+:\n|(?![\s\S]))/gm);
  for (const bloc of blocs) {
    const corps = bloc[2] as string;
    const nom = /name: (.+)/.exec(corps)?.[1]?.trim();
    if (nom === undefined) continue;
    if (nom.includes("${{ matrix.project }}")) {
      for (const [, projet] of corps.matchAll(/- project: (\S+)/g)) {
        noms.push(nom.replace("${{ matrix.project }}", projet as string));
      }
    } else {
      noms.push(nom);
    }
  }
  return noms;
}

describe("① `ci.yml` et `CLAUDE.md` nomment les mêmes contrôles", () => {
  it("le dépliage des matrices trouve bien tous les jobs", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire raison.* La CI a
    // porté 19 puis 21 contextes ; en dessous de 15, c'est le parseur qui a
    // cassé, pas la CI qui a maigri.
    expect(jobsDeLaCI().length).toBeGreaterThanOrEqual(15);
  });

  it("CHAQUE job de la CI est nommé dans `CLAUDE.md`", () => {
    /**
     * **UN JOB AJOUTÉ À `ci.yml` NE DEVIENT PAS REQUIS TOUT SEUL** — il faut le
     * cocher dans les réglages du dépôt, et le document doit le dire. L'écart
     * a déjà coûté une semaine de site non constructible (D122) et un
     * `TypeScript (fiches de test)` rouge que rien n'aurait arrêté (#438).
     *
     * La fiche ne peut pas lire la protection de branche hors ligne ; elle
     * garde le maillon qu'elle peut : **le document connaît la CI**.
     */
    const charte = lire("CLAUDE.md");
    const oublies = jobsDeLaCI().filter((job) => !charte.includes(job));
    expect(oublies).toEqual([]);
  });

  it("et aucun nom de job cité n’a disparu de la CI", () => {
    /**
     * Le sens inverse, et il compte autant : *une exception qui survit à son
     * objet devient un mensonge archivé* (la leçon de `couleurs.spec.ts` ④,
     * repayée par D223).
     *
     * On ne retient que les noms de la FORME d'un contexte de statut —
     * `Famille (détail)` — pour ne pas ramasser de la prose.
     */
    const charte = lire("CLAUDE.md");
    const connus = new Set(jobsDeLaCI());
    const familles = new Set(jobsDeLaCI().map((j) => j.replace(/ \(.*/, "")));
    const cites = [...charte.matchAll(/`([A-Za-zÀ-ÿ][^`]*? \([^`)]*\))`/g)]
      .map((m) => m[1] as string)
      // `TypeScript (…)` est une marque de PLACE, pas un nom de contexte : le
      // tableau s'en sert pour nommer la famille. *On distingue ce qui nomme
      // de ce qui désigne une colonne.*
      .filter((n) => !n.includes("…"))
      .filter((n) => familles.has(n.replace(/ \(.*/, "")));
    expect(cites.length).toBeGreaterThan(0); // la charte en cite bien
    expect(cites.filter((n) => !connus.has(n))).toEqual([]);
  });
});

describe("② les comptes écrits sont ceux des matrices", () => {
  const compte = (famille: string): number =>
    jobsDeLaCI().filter((j) => j.startsWith(`${famille} (`)).length;

  it.each([
    ["TypeScript", 9],
    ["Tests unitaires", 9],
  ])("`%s` : la charte annonce le nombre réel", (famille, attendu) => {
    /**
     * **DEUX CHIFFRES SE CONTREDISAIENT DANS LE MÊME PARAGRAPHE** avant D225 :
     * « TypeScript ×8 » (les projets, `fiches de test` compté à part) et
     * « unit tests ×6 », alors que `Tests unitaires (user-ui)` est requis
     * depuis le 28/11 et que la ligne au-dessus le disait.
     *
     * *Deux chiffres contradictoires coûtent plus qu'un chiffre absent : ils
     * font douter des deux.*
     */
    expect(compte(famille as string)).toBe(attendu);
    const charte = lire("CLAUDE.md");
    const ligne = new RegExp(`\`${famille} \\(…\\)\`[^|]*\\|\\s*\\*\\*(\\d+)\\*\\*`);
    expect(ligne.exec(charte)?.[1]).toBe(String(attendu));
  });

  it("et le total fait bien les 24 jobs que `ci.yml` déplie", () => {
    /**
     * La règle de comptage du dépôt : on compare des LISTES, jamais des
     * totaux — mais le total doit quand même tomber juste.
     *
     * **24 joués, 21 requis** : TROIS tournent sur chaque PR sans rien bloquer
     * tant que personne ne les a cochés dans la protection de branche —
     * `Tests unitaires (api-gateway)` (A227, 08/12/2026), `Fiches des
     * scripts (node --test)` (R66, 18/12/2026) et `Tests unitaires (admin-ui)`
     * (R75.1, 18/12/2026). *Un job ajouté à `ci.yml` ne
     * devient jamais requis tout seul* (D122, #438) — et cette fiche ne peut
     * pas lire la protection hors ligne, donc elle garde le maillon qu'elle
     * peut : le nombre de jobs JOUÉS, et le fait que la charte les nomme tous.
     *
     * ⚠️ **Ce nombre a été mis à jour PARCE QUE la fiche a rougi**, et c'est
     * son travail : ajouter un job sans toucher ici est précisément l'écart
     * qu'elle existe pour rendre impossible.
     */
    expect(jobsDeLaCI()).toHaveLength(24);
  });
});

describe("③ ce que la charte NE garde pas, et pourquoi c’est écrit", () => {
  it("le chiffre de `npm audit` porte sa DATE", () => {
    /**
     * Il change sans qu'une ligne du dépôt ne bouge : une fiche qui le fixerait
     * rougirait pour rien, et serait désactivée. Ce qu'on peut exiger, c'est
     * qu'il soit **daté** — faute de quoi il se lit comme un état courant.
     *
     * Le précédent est le handoff du 03/12, périmé quatre minutes après son
     * écriture pour avoir recopié un état sans date.
     */
    const charte = lire("CLAUDE.md");
    const bloc = /npm audit[\s\S]{0,1200}/.exec(charte)?.[0] ?? "";
    expect(bloc).toMatch(/[Mm]easured \d{2}\/\d{2}\/\d{4}|mesur[ée] le \d{2}\/\d{2}\/\d{4}/);
  });

  it("et il nomme les CRITIQUES, parce qu’un cadrage périmé désarme", () => {
    // Le texte précédent concluait « la plupart sont des downgrades Nx » : une
    // session en déduisait « l'audit est du bruit » et passait à côté d'une
    // exécution de code à distance.
    const charte = lire("CLAUDE.md");
    expect(charte).toMatch(/CRITICAL|critiques?/);
    expect(charte).toContain("chore/deps");
  });
});
