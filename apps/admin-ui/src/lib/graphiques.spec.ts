/**
 * graphiques.spec.ts — LES PREMIÈRES FICHES DU BACK-OFFICE (R75.1).
 * =================================================================
 * `apps/admin-ui` portait **66 fichiers et 6 419 lignes sans une seule fiche**.
 * Celles-ci sont les premières, et elles visent la seule partie d'un graphique
 * qui peut être FAUSSE : sa géométrie. *Un `<path>` mal dessiné se voit ; une
 * échelle fausse se croit.*
 *
 * Elles épinglent les **quatre mensonges** qu'un graphique sait dire, parce que
 * chacun est silencieux : aucun ne lève d'erreur, aucun ne noircit un écran.
 */
import {
  abscisse,
  barresDuGraphique,
  cadre,
  cheminDeLaCourbe,
  courbeEstInvisible,
  descriptionAccessible,
  descriptionAccessibleComparee,
  graduations,
  indexLePlusProche,
  libelleDePeriode,
  ordonnee,
  pasDesEtiquettes,
  plafondCommun,
  plafondDeLEchelle,
  type PointDeCourbe,
} from "@/lib/graphiques";

const C = cadre(480, 220, false);
const pt = (x: string, y: number): PointDeCourbe => ({ x, label: x, short: x, y });

describe("① le plafond de l'échelle ne vaut JAMAIS zéro", () => {
  it("rend 1 quand toutes les valeurs sont nulles — sinon y/0 donne NaN", () => {
    expect(plafondDeLEchelle([0, 0, 0])).toBe(1);
  });

  it("rend 1 sur une série vide", () => {
    expect(plafondDeLEchelle([])).toBe(1);
  });

  it("⛔ ne laisse JAMAIS passer un NaN dans une ordonnée", () => {
    // C'est le défaut que tout ceci existe pour empêcher : un NaN dans un
    // attribut SVG fait disparaître l'élément SANS erreur.
    const plafond = plafondDeLEchelle([0, 0]);
    expect(Number.isFinite(ordonnee(0, plafond, C))).toBe(true);
    expect(Number.isFinite(ordonnee(Number.NaN, plafond, C))).toBe(true);
  });

  it("ignore les valeurs non finies plutôt que de les propager", () => {
    expect(plafondDeLEchelle([10, Number.NaN, Number.POSITIVE_INFINITY, 4])).toBe(10);
  });

  it("ramène une valeur négative au plancher, visible, plutôt que hors cadre", () => {
    const bas = C.hauteur - C.margeBas;
    expect(ordonnee(-500, 100, C)).toBe(bas);
  });

  it("une valeur au-dessus du plafond est bornée au sommet, jamais au-dessus", () => {
    expect(ordonnee(1_000, 100, C)).toBe(C.margeHaut);
  });
});

describe("② l'échelle part de zéro, et le sommet touche la marge haute", () => {
  it("la valeur nulle est au bas du cadre", () => {
    expect(ordonnee(0, 50, C)).toBe(C.hauteur - C.margeBas);
  });

  it("la valeur maximale est en haut du cadre", () => {
    expect(ordonnee(50, 50, C)).toBe(C.margeHaut);
  });

  it("la moitié de la valeur est au MILIEU — une échelle tronquée exagérerait", () => {
    const haut = ordonnee(50, 50, C);
    const bas = ordonnee(0, 50, C);
    expect(ordonnee(25, 50, C)).toBeCloseTo((haut + bas) / 2, 6);
  });
});

describe("③ une comparaison se fait sur UNE échelle, jamais deux", () => {
  it("le plafond commun est celui de la plus grande série", () => {
    const inscriptions = [pt("a", 3_000), pt("b", 2_400)];
    const litiges = [pt("a", 3), pt("b", 2)];
    expect(plafondCommun([inscriptions, litiges])).toBe(3_000);
  });

  it("⛔ sur ce plafond commun, 3 litiges ne montent PAS au sommet", () => {
    // Le mensonge visé : deux séries chacune à son échelle atteignent le même
    // sommet, et l'œil conclut qu'elles varient ensemble.
    const plafond = plafondCommun([[pt("a", 3_000)], [pt("a", 3)]]);
    expect(ordonnee(3, plafond, C)).toBeGreaterThan(ordonnee(3_000, plafond, C));
    expect(ordonnee(3, plafond, C)).toBeCloseTo(C.hauteur - C.margeBas, 0);
  });

  it("rend 1 quand toutes les séries sont vides", () => {
    expect(plafondCommun([[], []])).toBe(1);
  });
});

describe("④ une courbe d'un seul point ne dessine AUCUN segment", () => {
  it("le signale, pour que l'appelant peigne un point", () => {
    expect(courbeEstInvisible([pt("a", 5)])).toBe(true);
    expect(courbeEstInvisible([pt("a", 5), pt("b", 6)])).toBe(false);
    expect(courbeEstInvisible([])).toBe(false);
  });

  it("le chemin d'un point unique est un `M` seul — valide et invisible", () => {
    const d = cheminDeLaCourbe([pt("a", 5)], 10, C);
    expect(d.startsWith("M")).toBe(true);
    expect(d).not.toContain("L");
  });

  it("une série vide rend un chemin vide, sans jeter", () => {
    expect(cheminDeLaCourbe([], 10, C)).toBe("");
  });
});

describe("les abscisses couvrent tout le cadre utile", () => {
  it("le premier point est sur la marge gauche, le dernier sur la marge droite", () => {
    expect(abscisse(0, 5, C)).toBe(C.margeGauche);
    expect(abscisse(4, 5, C)).toBe(C.largeur - C.margeDroite);
  });

  it("les points sont régulièrement espacés", () => {
    const pas = abscisse(1, 5, C) - abscisse(0, 5, C);
    expect(abscisse(2, 5, C) - abscisse(1, 5, C)).toBeCloseTo(pas, 6);
    expect(abscisse(3, 5, C) - abscisse(2, 5, C)).toBeCloseTo(pas, 6);
  });

  it("un point unique ne divise pas par zéro", () => {
    expect(Number.isFinite(abscisse(0, 1, C))).toBe(true);
  });
});

describe("les barres — pour des comptages discrets par période", () => {
  it("une barre par point, jamais une de moins", () => {
    expect(barresDuGraphique([pt("a", 1), pt("b", 2), pt("c", 3)], 3, C)).toHaveLength(3);
  });

  it("⛔ une série d'UN point ne donne pas une largeur infinie", () => {
    // On divise par n, jamais par n−1 : c'est le piège exact de `abscisse`,
    // qui ne doit PAS être recopié ici.
    const [b] = barresDuGraphique([pt("a", 7)], 10, C);
    expect(Number.isFinite(b.largeur)).toBe(true);
    expect(b.largeur).toBeGreaterThan(0);
  });

  it("une valeur nulle rend une hauteur de 0, jamais un négatif", () => {
    // Une hauteur négative fait disparaître le `<rect>` en silence.
    for (const b of barresDuGraphique([pt("a", 0), pt("b", 0)], 1, C)) {
      expect(b.hauteur).toBeGreaterThanOrEqual(0);
    }
  });

  it("les barres restent DANS le cadre utile", () => {
    for (const b of barresDuGraphique([pt("a", 1), pt("b", 9)], 9, C)) {
      expect(b.gauche).toBeGreaterThanOrEqual(C.margeGauche);
      expect(b.gauche + b.largeur).toBeLessThanOrEqual(C.largeur - C.margeDroite + 0.001);
      expect(b.haut).toBeGreaterThanOrEqual(C.margeHaut);
      expect(b.haut + b.hauteur).toBeLessThanOrEqual(C.hauteur - C.margeBas + 0.001);
    }
  });

  it("la barre la plus haute est celle de la plus grande valeur", () => {
    const [petite, grande] = barresDuGraphique([pt("a", 1), pt("b", 9)], 9, C);
    expect(grande.hauteur).toBeGreaterThan(petite.hauteur);
  });
});

describe("le point le plus proche du curseur", () => {
  it("le bord gauche désigne le premier, le bord droit le dernier", () => {
    expect(indexLePlusProche(0, 5, C)).toBe(0);
    expect(indexLePlusProche(1, 5, C)).toBe(4);
  });

  it("rend −1 sur une série vide plutôt qu'un index faux", () => {
    expect(indexLePlusProche(0.5, 0, C)).toBe(-1);
  });

  it("borne un ratio hors de [0, 1] au lieu de sortir du tableau", () => {
    expect(indexLePlusProche(-3, 5, C)).toBe(0);
    expect(indexLePlusProche(9, 5, C)).toBe(4);
    expect(indexLePlusProche(Number.NaN, 5, C)).toBe(0);
  });
});

describe("les étiquettes d'axe ne se chevauchent pas", () => {
  it("toutes sont montrées quand elles tiennent", () => {
    expect(pasDesEtiquettes(5, 6)).toBe(1);
  });

  it("une sur N quand il y en a trop", () => {
    expect(pasDesEtiquettes(52, 6)).toBe(9);
  });

  it("ne rend jamais 0 — un pas nul bouclerait à l'infini", () => {
    expect(pasDesEtiquettes(0, 6)).toBe(1);
    expect(pasDesEtiquettes(10, 0)).toBe(1);
  });
});

describe("les graduations", () => {
  it("vont de zéro au plafond, bornes incluses", () => {
    const g = graduations(100, 5);
    expect(g[0]).toBe(0);
    expect(g[g.length - 1]).toBe(100);
    expect(g).toHaveLength(5);
  });

  it("sont régulièrement réparties", () => {
    expect(graduations(100, 5)).toEqual([0, 25, 50, 75, 100]);
  });
});

describe("⛔ la description accessible — un graphique sans texte est MUET", () => {
  it("énonce chaque point avec son libellé et sa valeur mise en forme", () => {
    const d = descriptionAccessible("Inscriptions", [pt("s1", 12), pt("s2", 30)], (y) => `${y}`);
    expect(d).toBe("Inscriptions : s1 12, s2 30");
  });

  it("dit « aucune donnée » plutôt que de rendre un libellé tronqué", () => {
    expect(descriptionAccessible("Litiges", [], String)).toBe("Litiges : aucune donnée sur la période");
  });

  it("passe par la mise en forme fournie — une somme en centimes ne s'énonce pas brute", () => {
    const d = descriptionAccessible("Encaissé", [pt("s1", 2_485)], (y) => `${(y / 100).toFixed(2)} EUR`);
    expect(d).toContain("24.85 EUR");
    expect(d).not.toContain("2485");
  });

  it("la version comparée nomme CHAQUE série — sinon on ne sait pas qui est qui", () => {
    const d = descriptionAccessibleComparee(
      "Activité",
      [
        { nom: "Inscriptions", points: [pt("s1", 10)] },
        { nom: "Litiges", points: [pt("s1", 2)] },
      ],
      String
    );
    expect(d).toContain("Inscriptions : s1 10");
    expect(d).toContain("Litiges : s1 2");
  });
});

describe("les libellés de période sont en UTC, et le restent", () => {
  it("un mois porte son nom et son année, en capitale", () => {
    expect(libelleDePeriode({ periodStart: "2026-07-01T00:00:00.000Z" }, "month")).toBe("Juillet 2026");
  });

  it("une semaine va du lundi au dimanche", () => {
    expect(libelleDePeriode({ periodStart: "2026-06-29T00:00:00.000Z" }, "week")).toBe("29 juin → 5 juil. 2026");
  });

  it("⛔ une semaine à cheval sur deux années porte les DEUX", () => {
    // Sans cela, « 29 déc. → 4 janv. 2027 » laisse croire que le 29 décembre
    // est de 2027 : un mensonge d'une seule journée, le plus dur à repérer.
    const l = libelleDePeriode({ periodStart: "2026-12-28T00:00:00.000Z" }, "week");
    expect(l).toContain("2026");
    expect(l).toContain("2027");
  });

  it("⚠️ met en forme en UTC, pas en heure locale", () => {
    // Un minuit UTC s'imprimerait la VEILLE sous un fuseau négatif, et le
    // lendemain sous un fuseau positif suffisamment grand. La borne est celle
    // du serveur : elle doit s'afficher telle quelle.
    expect(libelleDePeriode({ periodStart: "2026-07-01T00:00:00.000Z" }, "week", true)).toBe("1 juil.");
  });

  it("une date invalide rend une chaîne vide plutôt que « Invalid Date »", () => {
    expect(libelleDePeriode({ periodStart: "pas-une-date" }, "week")).toBe("");
    expect(libelleDePeriode({ periodStart: "" }, "month")).toBe("");
  });
});

describe("le cadre s'élargit à gauche quand l'unité est monétaire", () => {
  it("parce que « 1 250 EUR » ne tient pas dans la gouttière d'un compteur", () => {
    expect(cadre(480, 220, true).margeGauche).toBeGreaterThan(cadre(480, 220, false).margeGauche);
  });
});
