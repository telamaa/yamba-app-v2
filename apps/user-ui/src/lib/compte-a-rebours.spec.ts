/**
 * compte-a-rebours.spec.ts — R41.8 : le temps qu'il reste pour répondre.
 * ======================================================================
 * **La règle qui tient tout le lot** : le temps restant se calcule depuis
 * `expiresAt`, SERVI par le serveur, et depuis l'horloge au moment où on
 * regarde — **jamais depuis un minuteur local**.
 *
 * Un minuteur qui décrémente une valeur initiale dérive, **s'arrête en
 * arrière-plan** sur mobile, et repart faux au réveil. *Un compte à rebours qui
 * a dormi ment avec aplomb* : il affiche « 3 h » quand il en reste une, et
 * personne ne le soupçonne.
 */
import { HEURES_AVANT_ALERTE, presseDeRepondre, tempsRestant } from "./compte-a-rebours";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const T0 = new Date("2026-12-14T10:00:00.000Z");
const dans = (ms: number) => new Date(T0.getTime() + ms);
const H = 3_600_000;
const MIN = 60_000;

describe("tempsRestant — le découpage", () => {
  it("rend les heures et les minutes restantes", () => {
    const r = tempsRestant(dans(23 * H + 12 * MIN), T0);
    expect(r).toMatchObject({ expire: false, heures: 23, minutes: 12 });
  });

  /**
   * **ON ARRONDIT VERS LE BAS, et c'est une décision.** À 23 h 59 min 40 s,
   * arrondir au supérieur afficherait « 24 h » — *plus* de temps qu'il n'en
   * reste, au moment précis où l'exactitude compte. *Un délai annoncé plus long
   * que le délai réel est une promesse non tenue.*
   */
  it("arrondit vers le BAS, jamais vers le haut", () => {
    const r = tempsRestant(dans(23 * H + 59 * MIN + 40_000), T0);
    expect(r.heures).toBe(23);
    expect(r.minutes).toBe(59);
  });

  it("une minute qui finit n'emprunte pas à l'heure suivante", () => {
    expect(tempsRestant(dans(59 * MIN + 59_000), T0)).toMatchObject({ heures: 0, minutes: 59 });
    expect(tempsRestant(dans(60 * MIN), T0)).toMatchObject({ heures: 1, minutes: 0 });
  });

  it("rend aussi le total en secondes, pour un autre découpage", () => {
    expect(tempsRestant(dans(90 * MIN), T0).secondes).toBe(5400);
  });
});

describe("tempsRestant — les bords", () => {
  it("une échéance passée est EXPIRÉE, sans valeur négative", () => {
    const r = tempsRestant(dans(-5 * H), T0);
    expect(r.expire).toBe(true);
    expect(r.heures).toBe(0);
    expect(r.minutes).toBe(0);
    expect(r.secondes).toBe(0);
  });

  it("l'instant exact de l'échéance est déjà expiré", () => {
    expect(tempsRestant(T0, T0).expire).toBe(true);
  });

  /**
   * *Une échéance absente n'est pas une échéance dépassée.* Rendre « expiré »
   * pour une donnée manquante afficherait « demande expirée » sur une demande
   * parfaitement vivante — le défaut de famille de `formatExpiresIn`, qui
   * rendait « NaN mois » (A224 lot 3).
   */
  it.each([null, undefined, "", "pas-une-date"])("une échéance illisible (%s) n'est PAS expirée", (v) => {
    const r = tempsRestant(v as never, T0);
    expect(r.expire).toBe(false);
    expect(r.avancement).toBeNull();
  });

  it("accepte une Date comme une chaîne ISO", () => {
    expect(tempsRestant(dans(2 * H), T0)).toEqual(tempsRestant(dans(2 * H).toISOString(), T0));
  });
});

describe("avancement — la barre de progression", () => {
  /** *Une barre sans origine est une barre qui invente son échelle.* */
  it("sans début connu, aucun avancement n'est rendu", () => {
    expect(tempsRestant(dans(12 * H), T0).avancement).toBeNull();
  });

  it("à la moitié de la fenêtre, l'avancement vaut la moitié", () => {
    const debut = dans(-12 * H);
    const fin = dans(12 * H);
    expect(tempsRestant(fin, T0, debut).avancement).toBeCloseTo(0.5, 5);
  });

  it("à l'ouverture il vaut 0, à l'échéance il vaut 1", () => {
    expect(tempsRestant(dans(24 * H), T0, T0).avancement).toBe(0);
    expect(tempsRestant(T0, T0, dans(-24 * H)).avancement).toBe(1);
  });

  /** Une horloge locale en avance ne doit pas sortir la barre de son cadre. */
  it("il reste borné entre 0 et 1 même avec une horloge fausse", () => {
    const avance = tempsRestant(dans(24 * H), dans(-48 * H), T0).avancement;
    expect(avance).toBe(0);
    const retard = tempsRestant(dans(1 * H), dans(48 * H), T0).avancement;
    expect(retard).toBe(1);
  });

  /** Une fenêtre absurde (fin avant début) ne rend pas une barre absurde. */
  it("une fenêtre inversée ne rend aucun avancement", () => {
    expect(tempsRestant(dans(2 * H), T0, dans(5 * H)).avancement).toBeNull();
  });
});

describe("presseDeRepondre", () => {
  it(`alerte sous ${HEURES_AVANT_ALERTE} heures`, () => {
    expect(presseDeRepondre(tempsRestant(dans(HEURES_AVANT_ALERTE * H - MIN), T0))).toBe(true);
    expect(presseDeRepondre(tempsRestant(dans(HEURES_AVANT_ALERTE * H + MIN), T0))).toBe(false);
  });

  /** *Expiré n'est pas « pressé » : c'est fini.* Deux états, deux messages. */
  it("une demande expirée n'est pas « pressée »", () => {
    expect(presseDeRepondre(tempsRestant(dans(-1 * H), T0))).toBe(false);
  });

  it("une échéance inconnue n'alerte pas", () => {
    expect(presseDeRepondre(tempsRestant(null, T0))).toBe(false);
  });
});

describe("la règle reste pure, et c'est ce qui la rend fiable", () => {
  it("elle ne lit aucune horloge par défaut quand on lui en donne une", () => {
    // Deux appels avec le MÊME instant rendent le même résultat : aucune
    // dépendance cachée à Date.now() dans le corps.
    const a = tempsRestant(dans(3 * H), T0);
    const b = tempsRestant(dans(3 * H), T0);
    expect(a).toEqual(b);
  });

  it("aucun import, donc aucun minuteur possible", () => {
    const src = require("node:fs").readFileSync(
      require("node:path").join(__dirname, "compte-a-rebours.ts"),
      "utf8"
    ) as string;
    // *On dépouille les commentaires avant de chercher* : l'en-tête EXPLIQUE
    // pourquoi un minuteur est proscrit, et il le nomme. Une fiche qui cherche
    // une chaîne sans dépouiller rougit sur sa propre justification — sixième
    // fois dans ce dépôt, et cette fois elle m'est arrivée à moi.
    const nu = sansCommentaires(src);
    expect(nu).not.toMatch(/^\s*import\s/m);
    expect(nu).not.toMatch(/setInterval|setTimeout/);
    expect(nu.length).toBeGreaterThan(500);
  });
});
