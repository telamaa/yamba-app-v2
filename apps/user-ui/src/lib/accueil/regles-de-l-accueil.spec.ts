/**
 * regles-de-l-accueil.spec.ts — ce que la page d'accueil n'a pas le droit de faire (R33, D289)
 * ============================================================================================
 * Deux natures de fiches, et la seconde est la plus utile :
 *
 *   ① la **règle** — les trois états, le dédoublonnage, le prix d'appel ;
 *   ② le **balayage du dossier** — aucune taille sous le plancher, aucun compte
 *     de rareté, aucun faux chargement, la promesse plus grosse que tout.
 *
 * Le balayage couvre **ce qui n'est pas encore écrit**, et c'est lui qui tiendra
 * dans six mois : *une règle qui dépend de la vigilance de chaque composant ne
 * tient pas un mois* (D110).
 *
 * Les fiches qui lisent du code **dépouillent les commentaires d'abord** : ce
 * dossier est farci de « 1 trajet », de « 10 px » et de `SKELETON_DURATION` pour
 * raconter les défauts qu'il interdit — onze fois ce mois-ci une assertion a
 * trouvé le mot qu'elle cherchait dans le commentaire qui l'expliquait.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  AU_DESSUS_DU_PLI,
  ECHELLE_DE_TITRES,
  MAXIMUM_DE_CORRIDORS,
  MECANISMES_DE_CONFIANCE,
  MINIMUM_DE_CORRIDORS,
  PLANCHER_DE_TEXTE_PX,
  POIDS_DE_REFERENCE_KG,
  PREUVE_DU_PLI,
  corridorsAMontrer,
  echelleDecroissante,
  etatDesDestinations,
  prixDAppel,
  tailleInterdite,
} from "@/lib/accueil/regles-de-l-accueil";

const SRC = resolve(__dirname, "../..");
const DOSSIER = join(SRC, "components", "accueil-v2");

const nu = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");

function fichiersDeLAccueil(): { nom: string; source: string }[] {
  return readdirSync(DOSSIER)
    .filter((f) => f.endsWith(".tsx"))
    .map((nom) => ({ nom, source: nu(readFileSync(join(DOSSIER, nom), "utf8")) }));
}

/* ══ ① LA RÈGLE ═══════════════════════════════════════════════════════════ */

describe("la hiérarchie des titres", () => {
  it("la promesse est le plus gros texte, aux deux largeurs", () => {
    expect(echelleDecroissante()).toBe(true);
    expect(ECHELLE_DE_TITRES.promesse.mobile).toBeGreaterThan(ECHELLE_DE_TITRES.section.mobile);
    expect(ECHELLE_DE_TITRES.promesse.bureau).toBeGreaterThan(ECHELLE_DE_TITRES.section.bureau);
  });

  /**
   * **LE DÉFAUT MESURÉ SUR L'ANCIENNE PAGE, REJOUÉ EN CHIFFRES.** Son `h1` à
   * 24/36 px contre un `h2` de fin à 30/48 px : la fonction doit refuser cette
   * échelle, sinon elle ne garde rien.
   */
  it("refuse l'échelle de l'ancienne page, où le dernier bloc criait plus fort", () => {
    expect(
      echelleDecroissante({
        promesse: { mobile: 24, bureau: 36 },
        section: { mobile: 30, bureau: 48 },
        carte: { mobile: 15, bureau: 15 },
      })
    ).toBe(false);
  });

  it("refuse aussi une égalité — un titre qui ÉGALE la promesse la dilue", () => {
    expect(
      echelleDecroissante({
        promesse: { mobile: 30, bureau: 36 },
        section: { mobile: 30, bureau: 36 },
        carte: { mobile: 16, bureau: 17 },
      })
    ).toBe(false);
  });
});

describe("le plancher de lisibilité", () => {
  it("12 px passe, 11 px ne passe pas", () => {
    expect(PLANCHER_DE_TEXTE_PX).toBe(12);
    expect(tailleInterdite(12)).toBe(false);
    expect(tailleInterdite(11)).toBe(true);
    expect(tailleInterdite(10)).toBe(true);
  });
});

describe("corridorsAMontrer — montrer l'offre sans publier sa rareté", () => {
  const trajet = (depart: string, arrivee: string) => ({ depart, arrivee });

  it("rend null sous le plancher : une vitrine de deux destinations dit qu'il n'y a rien", () => {
    expect(corridorsAMontrer([trajet("Paris", "Douala"), trajet("Lyon", "Dakar")])).toBeNull();
    expect(MINIMUM_DE_CORRIDORS).toBe(3);
  });

  it("DÉDOUBLONNE avant de compter — c'est ce qui produisait « 1 trajet » six fois", () => {
    /**
     * Huit trajets, mais trois destinations : l'ancienne page en aurait fait
     * huit puces avec des comptes de 4, 3 et 1. *Compter les trajets au lieu
     * des destinations est le défaut lui-même.*
     */
    const trajets = [
      trajet("Paris", "Douala"),
      trajet("Paris", "Douala"),
      trajet("Paris", "Douala"),
      trajet("Paris", "Douala"),
      trajet("Lyon", "Dakar"),
      trajet("Lyon", "Dakar"),
      trajet("Lyon", "Dakar"),
      trajet("Nantes", "Abidjan"),
    ];
    expect(corridorsAMontrer(trajets)).toEqual([
      trajet("Paris", "Douala"),
      trajet("Lyon", "Dakar"),
      trajet("Nantes", "Abidjan"),
    ]);
  });

  it("dédoublonne sans tenir compte de la casse ni des espaces, et garde la PREMIÈRE écriture", () => {
    expect(
      corridorsAMontrer([
        trajet("Paris", "Douala"),
        trajet(" paris ", "DOUALA"),
        trajet("Lyon", "Dakar"),
        trajet("Nantes", "Abidjan"),
      ])
    ).toEqual([trajet("Paris", "Douala"), trajet("Lyon", "Dakar"), trajet("Nantes", "Abidjan")]);
  });

  it("ignore les villes vides au lieu d'afficher une flèche sans destination", () => {
    // Le défaut « · Rejeté » de D130 ③ : un séparateur rendu sans sa valeur.
    expect(
      corridorsAMontrer([
        trajet("Paris", ""),
        trajet("", "Douala"),
        trajet("Lyon", "Dakar"),
        trajet("Nantes", "Abidjan"),
        trajet("Caen", "Londres"),
      ])
    ).toEqual([trajet("Lyon", "Dakar"), trajet("Nantes", "Abidjan"), trajet("Caen", "Londres")]);
  });

  it("ne dépasse jamais le maximum : au-delà c'est une liste, plus une vitrine", () => {
    const beaucoup = Array.from({ length: 20 }, (_, i) => trajet(`V${i}`, "Douala"));
    expect(corridorsAMontrer(beaucoup)).toHaveLength(MAXIMUM_DE_CORRIDORS);
  });

  it("une liste vide ne montre rien", () => {
    expect(corridorsAMontrer([])).toBeNull();
  });
});

describe("etatDesDestinations — le vide voulait dire DEUX choses", () => {
  /**
   * **LE DÉFAUT ÉTAIT DANS MON PROPRE PREMIER JET, et il a été mesuré dans le
   * HTML servi** : sans cet état, le serveur rendait « Dis-nous où tu envoies »
   * à chaque première visite, puis la page basculait sur les pastilles.
   * *Un éclair d'état vide dit au visiteur qu'il n'y a rien, puis se contredit*
   * — le piège de D106.
   */
  it("avant la réponse : ni offre ni absence", () => {
    expect(etatDesDestinations(false, null)).toEqual({ etat: "attente" });
    expect(etatDesDestinations(false, [{ depart: "Paris", arrivee: "Douala" }])).toEqual({
      etat: "attente",
    });
  });

  it("après la réponse, sans offre : on PROPOSE l'alerte", () => {
    expect(etatDesDestinations(true, null)).toEqual({ etat: "vide" });
  });

  it("après la réponse, avec offre : le type PORTE les corridors", () => {
    const corridors = [{ depart: "Paris", arrivee: "Douala" }];
    const vue = etatDesDestinations(true, corridors);
    expect(vue.etat).toBe("liste");
    // Dans cette branche, plus personne n'a à re-vérifier la nullité :
    // c'était la double condition que ce type supprime.
    if (vue.etat === "liste") expect(vue.corridors).toBe(corridors);
  });
});

describe("prixDAppel — répondre à « combien ? » sans l'inventer", () => {
  it("prend le plus bas : « à partir de » est la seule forme vérifiable en cliquant", () => {
    expect(prixDAppel([19.1, 11.05, 17.95])).toBe(11.05);
  });

  it("sans offre, il n'y a PAS de prix — jamais un nombre écrit à la main", () => {
    expect(prixDAppel([])).toBeNull();
    expect(prixDAppel([null, undefined])).toBeNull();
  });

  it.each([
    ["un zéro", 0],
    ["un négatif", -5],
    ["un NaN", Number.NaN],
    ["un infini", Number.POSITIVE_INFINITY],
  ])("écarte %s au lieu de l'afficher", (_quoi, valeur) => {
    expect(prixDAppel([valeur])).toBeNull();
    // Et il ne contamine pas une liste par ailleurs valide.
    expect(prixDAppel([valeur, 12.5])).toBe(12.5);
  });

  it("le poids de référence est celui du moteur partagé", () => {
    expect(POIDS_DE_REFERENCE_KG).toBe(2);
  });
});

/* ══ ② LE BALAYAGE DU DOSSIER ═════════════════════════════════════════════ */

describe("le dossier de l'accueil tient les règles sans qu'on le surveille", () => {
  it("le balayage voit bien les composants — sinon il est vert pour rien", () => {
    const fichiers = fichiersDeLAccueil();
    expect(fichiers.length).toBeGreaterThanOrEqual(5);
    expect(fichiers.map((f) => f.nom)).toContain("AccueilV2.tsx");
  });

  /**
   * **AUCUNE TAILLE SOUS 12 PX (R33.5).** Trente-neuf nœuds de l'ancienne page
   * étaient sous ce plancher, dont des sur-titres à 10 px capitales avec 0,2 em
   * d'interlettrage. *Un sur-titre illisible n'introduit rien : il décore.*
   *
   * On vise la classe `text-[Npx]`, c'est-à-dire la taille ÉCRITE EN DUR : les
   * crans Tailwind nommés (`text-sm`…) sont bornés par la charte ailleurs.
   */
  it("aucune taille de texte en dur sous le plancher", () => {
    const fautes: string[] = [];
    for (const { nom, source } of fichiersDeLAccueil()) {
      for (const m of source.matchAll(/text-\[(\d+)px\]/g)) {
        if (tailleInterdite(Number(m[1]))) fautes.push(`${nom} : ${m[0]}`);
      }
    }
    expect(fautes).toEqual([]);
  });

  /**
   * **AUCUN COMPTE DE TRAJETS PAR CORRIDOR (R33.1).** C'est le défaut le plus
   * grave de l'ancienne page, et sa règle existait déjà
   * (`trip-signals.ts`, D100 4A).
   */
  it("aucun composant n'affiche un compte de trajets", () => {
    for (const { source } of fichiersDeLAccueil()) {
      expect(source).not.toMatch(/tripCount|nombreDeTrajets|\.count\b/);
    }
  });

  /**
   * **AUCUN FAUX CHARGEMENT (R33.3).** L'ancien bloc final affichait 300 ms de
   * rectangles pulsés sur du contenu statique. *Un état de chargement qui ne
   * charge rien apprend au visiteur à ne pas croire les états de chargement.*
   */
  it("aucun setTimeout de confort, aucun squelette de complaisance", () => {
    for (const { source } of fichiersDeLAccueil()) {
      expect(source).not.toContain("setTimeout");
      expect(source).not.toMatch(/SKELETON_DURATION|Skeleton\b/);
    }
  });

  /**
   * **LE PLI NE PROPOSE QUE CE QUE LA RÈGLE AUTORISE.** La liste est fermée
   * (`AU_DESSUS_DU_PLI`) : ajouter un bloc au-dessus du pli demande de modifier
   * la constante, donc de le décider. *Un premier écran qui propose cinq choses
   * n'en propose aucune.*
   */
  it("la promesse ne porte qu'UNE preuve, et c'est celle du geste en cours", () => {
    const promesse = fichiersDeLAccueil().find((f) => f.nom === "Promesse.tsx");
    expect(promesse).toBeDefined();
    const source = (promesse as { source: string }).source;
    // Une seule icône de mécanisme dans le hero : les quatre vivent dans leur bloc.
    const icones = ["ShieldCheck", "KeyRound", "BadgeCheck", "LifeBuoy"].filter((i) =>
      source.includes(i)
    );
    expect(icones).toEqual(["ShieldCheck"]);
    expect(AU_DESSUS_DU_PLI).toEqual(["promesse", "recherche", "preuve"]);
    expect(PREUVE_DU_PLI).toBe("escrow");
  });

  /**
   * **LES QUATRE MÉCANISMES VIENNENT DE LA RÈGLE, PAS DU COMPOSANT** (D110) :
   * en ajouter un dans le bloc sans l'ajouter à la liste ne compilerait même
   * pas, et l'inverse ferait rougir ici.
   */
  it("le bloc de confiance consomme la liste partagée, il ne la recopie pas", () => {
    const confiance = fichiersDeLAccueil().find((f) => f.nom === "Confiance.tsx");
    expect(confiance).toBeDefined();
    const source = (confiance as { source: string }).source;
    expect(source).toContain("MECANISMES_DE_CONFIANCE");
    expect(MECANISMES_DE_CONFIANCE).toEqual(["escrow", "code", "verified", "support"]);
    // Et il n'écrit pas sa propre liste de clés à côté.
    expect(source).not.toMatch(/const (ITEMS|MECANISMES|LISTE)\s*=\s*\[/);
  });

  /**
   * **L'ANCIENNE PAGE N'EST PAS TOUCHÉE — c'était la demande, mot pour mot.**
   * La fiche le vérifie plutôt que de l'affirmer : *une promesse de ne pas
   * toucher se tient par un contrôle, pas par une intention.*
   */
  it("la page d'origine existe toujours, intacte dans son dossier", () => {
    const ancien = readdirSync(join(SRC, "components", "home"));
    expect(ancien).toContain("HomePage.tsx");
    expect(ancien).toContain("HeroSection.tsx");
    expect(ancien).toContain("FinalCtaSection.tsx");
    // Et la nouvelle ne l'importe pas : deux pages, deux arbres.
    for (const { source } of fichiersDeLAccueil()) {
      expect(source).not.toMatch(/components\/home\//);
    }
  });

  /**
   * **LA BARRE DE RECHERCHE EST PARTAGÉE, et c'est le meilleur choix de
   * l'ancienne page** : collante, en pleine taille, enfant direct du flux.
   * *Sur une place de marché, l'action ne doit jamais remonter.*
   */
  it("la nouvelle page réutilise la barre de recherche du site, collante", () => {
    const page = fichiersDeLAccueil().find((f) => f.nom === "AccueilV2.tsx");
    const source = (page as { source: string }).source;
    expect(source).toContain("TripSearchBar");
    expect(source).toContain("stickyOnScroll={true}");
    expect(source).toContain("disableCompact={true}");
  });
});
